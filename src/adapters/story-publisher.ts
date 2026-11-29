// What the stories script (scripts/stories.ts) does: upload, remove, pull and verify stories in
// Netlify Blobs. The local working copy is content/stories/<slug>.json and public/media/<slug>/.
// Tests run all of this against a local Blobs server, never the live site.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import type { Store } from '@netlify/blobs';
import { contentTypeFor, mediaKey, storyImagePaths } from '../core/media';
import { buildIndex, type StoryIndex } from '../core/story-index';
import type { Story } from '../core/types';
import { storyProblems } from '../core/validate';
import { readStoryFiles } from './json-files';
import { INDEX_KEY, mediaBlobKey, readIndex, storyKey, type MediaMetadata } from './netlify-blobs';
import { withUploadLock, type LockOptions } from './upload-lock';

export interface PublishOptions {
  /** Where messages go (console.log in the script). */
  log: (line: string) => void;
  /** ISO time for the index's updatedAt. */
  now: string;
  /** Lock timing (tests shorten it). */
  lock?: Omit<LockOptions, 'log'>;
}

/** Fingerprint of an image's bytes: the first 16 hex characters of its SHA-256. */
export function mediaHash(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex').slice(0, 16);
}

const toArrayBuffer = (b: Buffer): ArrayBuffer =>
  b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;

const localImage = (root: string, src: string) => path.join(root, 'public', src);

/** Every story stored in Blobs, read one by one (the index is rebuilt from these). */
async function storedStories(store: Store): Promise<Story[]> {
  const { blobs } = await store.list({ prefix: 'stories/' });
  const stories = await Promise.all(
    blobs.map(
      (b) => store.get(b.key, { type: 'json', consistency: 'strong' }) as Promise<Story | null>,
    ),
  );
  return stories.filter((s): s is Story => s !== null);
}

/** Rebuilds index.json from the stored stories and image versions, and saves it. */
export async function rebuildIndex(store: Store, now: string): Promise<StoryIndex> {
  const stories = await storedStories(store);
  const keys = [...new Set(stories.flatMap(storyImagePaths).map(mediaKey))].filter(
    (k): k is string => Boolean(k),
  );
  const versions: Record<string, string> = {};
  await Promise.all(
    keys.map(async (key) => {
      const found = await store.getMetadata(mediaBlobKey(key), { consistency: 'strong' });
      const hash = (found?.metadata as Partial<MediaMetadata> | undefined)?.hash;
      if (hash) versions[key] = hash;
    }),
  );
  const index = buildIndex(stories, versions, now);
  await store.setJSON(INDEX_KEY, index);
  return index;
}

/**
 * Rebuilds the index while holding the upload lock (src/adapters/upload-lock.ts), so two uploads at
 * the same time can't drop each other's story. Then checks the saved index: `present` must be in it,
 * `absent` must not.
 */
async function updateIndex(
  store: Store,
  { log, now, lock }: PublishOptions,
  present: string[],
  absent: string[] = [],
): Promise<StoryIndex> {
  const index = await withUploadLock(store, () => rebuildIndex(store, now), { ...lock, log });
  const saved = new Set((await readIndex(store))?.stories.map((s) => s.slug));
  const wrong = [
    ...present.filter((slug) => !saved.has(slug)).map((slug) => `${slug} is missing`),
    ...absent.filter((slug) => saved.has(slug)).map((slug) => `${slug} is still listed`),
  ];
  if (wrong.length) {
    throw new Error(
      `The story list didn't save correctly (${wrong.join(', ')}). Run the same command again.`,
    );
  }
  log(`Index updated: ${index.stories.length} stories live in Netlify Blobs.`);
  return index;
}

/**
 * Checks, then uploads the given stories (or every local story) with their images, then rebuilds
 * the index. Nothing is uploaded if any chosen story has a problem. Unchanged images are skipped.
 */
export async function uploadStories(
  store: Store,
  root: string,
  slugs: string[] | 'all',
  opts: PublishOptions,
): Promise<{ stories: number; uploaded: number; unchanged: number }> {
  const { log } = opts;
  const files = await readStoryFiles(root);
  const chosen =
    slugs === 'all' ? files : slugs.map((slug) => files.find((f) => f.fileName === `${slug}.json`));
  const missing = slugs === 'all' ? [] : slugs.filter((_, i) => !chosen[i]);
  if (missing.length) {
    throw new Error(
      `No story file for: ${missing.map((s) => `content/stories/${s}.json`).join(', ')}`,
    );
  }
  const picked = chosen.filter((f) => f !== undefined);
  if (!picked.length) throw new Error('No stories to upload in content/stories/.');

  const problems = picked.flatMap((f) =>
    storyProblems(f, (img) => existsSync(localImage(root, img))).map((p) => `${f.fileName}: ${p}`),
  );
  if (problems.length)
    throw new Error(`Fix these first (nothing was uploaded):\n  ${problems.join('\n  ')}`);

  let uploaded = 0;
  let unchanged = 0;
  for (const file of picked) {
    const story = file.data as Story;
    for (const src of storyImagePaths(story)) {
      const key = mediaKey(src);
      if (!key) continue; // a full https:// address
      const bytes = await readFile(localImage(root, src));
      const hash = mediaHash(bytes);
      const stored = await store.getMetadata(mediaBlobKey(key), { consistency: 'strong' });
      if ((stored?.metadata as Partial<MediaMetadata> | undefined)?.hash === hash) {
        unchanged++;
        continue;
      }
      const metadata: MediaMetadata = { hash, contentType: contentTypeFor(key) as string };
      await store.set(mediaBlobKey(key), toArrayBuffer(bytes), { metadata });
      log(`  ↑ image ${src}`);
      uploaded++;
    }
    await store.setJSON(storyKey(story.slug), story);
    log(`  ↑ story ${story.slug}${story.status === 'draft' ? ' (draft: stays hidden)' : ''}`);
  }
  await updateIndex(
    store,
    opts,
    picked.map((f) => (f.data as Story).slug),
  );
  return { stories: picked.length, uploaded, unchanged };
}

/** Removes one story and its image folder, then rebuilds the index. */
export async function removeStory(store: Store, slug: string, opts: PublishOptions): Promise<void> {
  const { log } = opts;
  const stories = await storedStories(store);
  if (!stories.some((s) => s.slug === slug))
    throw new Error(`No story "${slug}" in Netlify Blobs.`);
  const folder = `/media/${slug}/`;
  const users = stories.filter(
    (s) => s.slug !== slug && storyImagePaths(s).some((src) => src.startsWith(folder)),
  );
  if (users.length) {
    throw new Error(
      `Not removed: ${users.map((s) => s.slug).join(', ')} still use images in ${folder}`,
    );
  }
  await store.delete(storyKey(slug));
  const { blobs } = await store.list({ prefix: mediaBlobKey(`${slug}/`) });
  await Promise.all(blobs.map((b) => store.delete(b.key)));
  log(`  ✗ removed ${slug} and ${blobs.length} image(s)`);
  await updateIndex(store, opts, [], [slug]);
}

/** Copies every stored story and image into the local folders (overwriting same-named files). */
export async function pullStories(
  store: Store,
  root: string,
  log: (line: string) => void,
): Promise<{ stories: number; images: number }> {
  const stories = await storedStories(store);
  const storiesDir = path.join(root, 'content', 'stories');
  await mkdir(storiesDir, { recursive: true });
  for (const story of stories) {
    await writeFile(
      path.join(storiesDir, `${story.slug}.json`),
      `${JSON.stringify(story, null, 2)}\n`,
    );
  }
  const { blobs } = await store.list({ prefix: 'media/' });
  for (const b of blobs) {
    const data = await store.get(b.key, { type: 'arrayBuffer', consistency: 'strong' });
    if (!data) continue;
    const file = path.join(root, 'public', b.key);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, Buffer.from(data));
  }
  log(`Downloaded ${stories.length} stories and ${blobs.length} images.`);
  return { stories: stories.length, images: blobs.length };
}

/**
 * Compares the local stories and images with Netlify Blobs. Returns the differences in plain words;
 * empty means every local story is live, word for word and image for image.
 */
export async function verifyStories(store: Store, root: string): Promise<string[]> {
  const files = await readStoryFiles(root);
  const index = await readIndex(store);
  if (!index) return ['There is no story index in Netlify Blobs yet.'];
  const problems: string[] = [];
  for (const file of files) {
    if (file.data instanceof Error) {
      problems.push(`${file.fileName}: not valid JSON`);
      continue;
    }
    const local = file.data as Story;
    const remote: unknown = await store.get(storyKey(local.slug), {
      type: 'json',
      consistency: 'strong',
    });
    if (JSON.stringify(remote) !== JSON.stringify(local)) {
      problems.push(`${local.slug}: the story text differs from the live copy`);
    }
    if (!index.stories.some((s) => s.slug === local.slug)) {
      problems.push(`${local.slug}: not in the live index`);
    }
    for (const src of storyImagePaths(local)) {
      const key = mediaKey(src);
      if (!key) continue;
      const imageFile = localImage(root, src);
      if (!existsSync(imageFile)) {
        problems.push(`${local.slug}: local image missing: public${src}`);
        continue;
      }
      if (index.media[key] !== mediaHash(await readFile(imageFile))) {
        problems.push(`${local.slug}: image ${src} differs from the live copy`);
      }
    }
  }
  return problems;
}
