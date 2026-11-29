import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { INDEX_KEY, mediaBlobKey, readIndex, storyKey } from '../../src/adapters/netlify-blobs';
import {
  mediaHash,
  pullStories,
  rebuildIndex,
  removeStory,
  uploadStories,
  verifyStories,
} from '../../src/adapters/story-publisher';
import { LOCK_KEY } from '../../src/adapters/upload-lock';
import type { Story } from '../../src/core/types';
import { story } from '../fixtures';
import { startTestBlobs, type TestBlobs } from '../blobs-server';

let blobs: TestBlobs;
let root: string;
const lines: string[] = [];
const opts = { log: (l: string) => lines.push(l), now: '2026-11-28T12:00:00.000Z' };

async function addLocal(s: Story, images: Record<string, string> = {}) {
  await writeFile(
    path.join(root, 'content', 'stories', `${s.slug}.json`),
    JSON.stringify(s, null, 2),
  );
  for (const [src, body] of Object.entries(images)) {
    const file = path.join(root, 'public', src);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, body);
  }
}

const storyA = story({
  slug: 'a',
  cover: { src: '/media/a/cover.jpg', alt: 'A' },
  shorts: [{ title: 'S', cover: '/media/a/s1.jpg' }],
  timeline: [{ year: 1907, label: 'Panic', image: 'https://img.example.com/x.jpg' }],
});
const storyB = story({
  slug: 'b',
  status: 'draft',
  cover: { src: '/media/b/cover.jpg', alt: 'B' },
});

beforeEach(async () => {
  blobs = await startTestBlobs();
  root = await mkdtemp(path.join(os.tmpdir(), 'cnc-pub-'));
  await mkdir(path.join(root, 'content', 'stories'), { recursive: true });
  await writeFile(path.join(root, 'content', 'stories', '_template.json'), '{}');
  lines.length = 0;
});
afterEach(async () => {
  jest.restoreAllMocks();
  await blobs.stop();
  await rm(root, { recursive: true, force: true });
});

describe('uploadStories', () => {
  it('uploads every local story with its images, then builds the index', async () => {
    await addLocal(storyA, { '/media/a/cover.jpg': 'cover-a', '/media/a/s1.jpg': 'short-a' });
    await addLocal(storyB, { '/media/b/cover.jpg': 'cover-b' });
    const result = await uploadStories(blobs.store, root, 'all', opts);
    expect(result).toEqual({ stories: 2, uploaded: 3, unchanged: 0 });

    expect(await blobs.store.get(storyKey('a'), { type: 'json' })).toEqual(storyA);
    const index = await readIndex(blobs.store);
    expect(index?.stories.map((s) => s.slug)).toEqual(['a', 'b']);
    expect(index?.updatedAt).toBe(opts.now);
    expect(index?.media['a/cover.jpg']).toBe(mediaHash(Buffer.from('cover-a')));
    const img = await blobs.store.getWithMetadata(mediaBlobKey('a/s1.jpg'), { type: 'text' });
    expect(img?.data).toBe('short-a');
    expect(img?.metadata).toEqual({
      hash: mediaHash(Buffer.from('short-a')),
      contentType: 'image/jpeg',
    });
    expect(lines).toContain('  ↑ story b (draft: stays hidden)');
    expect(lines.at(-1)).toBe('Index updated: 2 stories live in Netlify Blobs.');
  });

  it('skips unchanged images and re-uploads a changed one (new version)', async () => {
    await addLocal(storyA, { '/media/a/cover.jpg': 'v1', '/media/a/s1.jpg': 'short' });
    await uploadStories(blobs.store, root, ['a'], opts);
    const before = (await readIndex(blobs.store))?.media['a/cover.jpg'];
    await addLocal(storyA, { '/media/a/cover.jpg': 'v2' });
    expect(await uploadStories(blobs.store, root, ['a'], opts)).toEqual({
      stories: 1,
      uploaded: 1,
      unchanged: 1,
    });
    const after = (await readIndex(blobs.store))?.media['a/cover.jpg'];
    expect(after).not.toBe(before);
    expect(after).toBe(mediaHash(Buffer.from('v2')));
  });

  it('uploads only the chosen story and keeps the others in the index', async () => {
    await addLocal(storyA, { '/media/a/cover.jpg': 'c', '/media/a/s1.jpg': 's' });
    await uploadStories(blobs.store, root, ['a'], opts);
    await addLocal(storyB, { '/media/b/cover.jpg': 'b' });
    await uploadStories(blobs.store, root, ['b'], opts);
    expect((await readIndex(blobs.store))?.stories.map((s) => s.slug)).toEqual(['a', 'b']);
  });

  it('uploads nothing when a story has a problem', async () => {
    await addLocal(storyA, { '/media/a/cover.jpg': 'c' }); // s1.jpg is missing
    await expect(uploadStories(blobs.store, root, ['a'], opts)).rejects.toThrow(
      /nothing was uploaded\):\n {2}a\.json: image not found: public\/media\/a\/s1\.jpg/,
    );
    expect(await blobs.store.get(INDEX_KEY)).toBeNull();
    expect((await blobs.store.list()).blobs).toEqual([]);
  });

  it('refuses unknown slugs and an empty folder', async () => {
    await expect(uploadStories(blobs.store, root, ['nope'], opts)).rejects.toThrow(
      'No story file for: content/stories/nope.json',
    );
    await expect(uploadStories(blobs.store, root, 'all', opts)).rejects.toThrow(
      /No stories to upload/,
    );
  });
});

describe('uploads at the same time', () => {
  it('keeps every story in the index when several uploads run at once', async () => {
    const slugs = ['p1', 'p2', 'p3', 'p4', 'p5'];
    for (const slug of slugs) {
      await addLocal(story({ slug, cover: { src: `/media/${slug}/c.jpg`, alt: slug } }), {
        [`/media/${slug}/c.jpg`]: slug,
      });
    }
    const fast = { ...opts, lock: { pollMs: 5 } };
    await Promise.all(slugs.map((slug) => uploadStories(blobs.store, root, [slug], fast)));
    expect((await readIndex(blobs.store))?.stories.map((s) => s.slug)).toEqual(slugs);
    expect(await blobs.store.get(LOCK_KEY)).toBeNull();
  });

  it('stops with a clear message if the saved index lost the story', async () => {
    await addLocal(storyA, { '/media/a/cover.jpg': 'c', '/media/a/s1.jpg': 's' });
    const realGet = blobs.store.get.bind(blobs.store);
    jest
      .spyOn(blobs.store, 'get')
      .mockImplementation(((key: string, o?: object) =>
        key === INDEX_KEY
          ? Promise.resolve({ schema: 1, updatedAt: opts.now, stories: [], media: {} })
          : realGet(key, o)) as typeof blobs.store.get);
    await expect(uploadStories(blobs.store, root, ['a'], opts)).rejects.toThrow(
      "The story list didn't save correctly (a is missing). Run the same command again.",
    );
  });
});

describe('rebuildIndex', () => {
  it('refuses to point the live site at an image that was never uploaded', async () => {
    await blobs.store.setJSON(storyKey('a'), story({ slug: 'a' }));
    await expect(rebuildIndex(blobs.store, opts.now)).rejects.toThrow(/Images not uploaded yet/);
  });
});

describe('removeStory', () => {
  beforeEach(async () => {
    await addLocal(storyA, { '/media/a/cover.jpg': 'c', '/media/a/s1.jpg': 's' });
    await addLocal(storyB, { '/media/b/cover.jpg': 'b' });
    await uploadStories(blobs.store, root, 'all', opts);
  });

  it('removes the story and its images, then rebuilds the index', async () => {
    await removeStory(blobs.store, 'a', opts);
    expect(await blobs.store.get(storyKey('a'))).toBeNull();
    expect((await blobs.store.list({ prefix: 'media/a/' })).blobs).toEqual([]);
    expect((await readIndex(blobs.store))?.stories.map((s) => s.slug)).toEqual(['b']);
    expect(lines).toContain('  ✗ removed a and 2 image(s)');
  });

  it('stops with a clear message if the saved index still lists the story', async () => {
    const realGet = blobs.store.get.bind(blobs.store);
    const stale = await readIndex(blobs.store);
    jest
      .spyOn(blobs.store, 'get')
      .mockImplementation(((key: string, o?: object) =>
        key === INDEX_KEY ? Promise.resolve(stale) : realGet(key, o)) as typeof blobs.store.get);
    await expect(removeStory(blobs.store, 'a', opts)).rejects.toThrow(/a is still listed/);
  });

  it('refuses an unknown story', async () => {
    await expect(removeStory(blobs.store, 'zzz', opts)).rejects.toThrow(
      'No story "zzz" in Netlify Blobs.',
    );
  });

  it('refuses when another story still uses its images', async () => {
    const c = story({ slug: 'c', cover: { src: '/media/a/cover.jpg', alt: 'C' } });
    await addLocal(c);
    await uploadStories(blobs.store, root, ['c'], opts);
    await expect(removeStory(blobs.store, 'a', opts)).rejects.toThrow(
      /c still use images in \/media\/a\//,
    );
    expect(await blobs.store.get(storyKey('a'))).not.toBeNull();
  });
});

describe('pullStories and verifyStories', () => {
  it('reports no index before anything is uploaded', async () => {
    expect(await verifyStories(blobs.store, root)).toEqual([
      'There is no story index in Netlify Blobs yet.',
    ]);
  });

  it('verifies an upload, then pulls an identical copy into an empty folder', async () => {
    await addLocal(storyA, { '/media/a/cover.jpg': 'c', '/media/a/s1.jpg': 's' });
    await uploadStories(blobs.store, root, 'all', opts);
    expect(await verifyStories(blobs.store, root)).toEqual([]);

    const fresh = await mkdtemp(path.join(os.tmpdir(), 'cnc-pull-'));
    try {
      expect(await pullStories(blobs.store, fresh, opts.log)).toEqual({ stories: 1, images: 2 });
      const pulled = JSON.parse(await readFile(path.join(fresh, 'content/stories/a.json'), 'utf8'));
      expect(pulled).toEqual(storyA);
      expect(await readFile(path.join(fresh, 'public/media/a/s1.jpg'), 'utf8')).toBe('s');
      expect(await verifyStories(blobs.store, fresh)).toEqual([]);
    } finally {
      await rm(fresh, { recursive: true, force: true });
    }
  });

  it('lists every difference between local and live copies', async () => {
    await addLocal(storyA, { '/media/a/cover.jpg': 'c', '/media/a/s1.jpg': 's' });
    await uploadStories(blobs.store, root, 'all', opts);
    await addLocal({ ...storyA, title: 'Changed' }, { '/media/a/cover.jpg': 'changed' });
    await rm(path.join(root, 'public/media/a/s1.jpg'));
    await addLocal(story({ slug: 'new', cover: { src: '/media/new/cover.jpg', alt: 'N' } }), {
      '/media/new/cover.jpg': 'n',
    });
    await writeFile(path.join(root, 'content/stories/broken.json'), '{ nope');
    expect(await verifyStories(blobs.store, root)).toEqual([
      'a: the story text differs from the live copy',
      'a: image /media/a/cover.jpg differs from the live copy',
      'a: local image missing: public/media/a/s1.jpg',
      'broken.json: not valid JSON',
      'new: the story text differs from the live copy',
      'new: not in the live index',
      'new: image /media/new/cover.jpg differs from the live copy',
    ]);
    expect(existsSync(path.join(root, 'public/media/a/cover.jpg'))).toBe(true);
  });
});
