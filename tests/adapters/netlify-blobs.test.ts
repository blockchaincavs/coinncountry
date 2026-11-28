import {
  INDEX_KEY,
  mediaBlobKey,
  netlifyBlobsSource,
  readIndex,
  readMedia,
} from '../../src/adapters/netlify-blobs';
import { buildIndex } from '../../src/core/story-index';
import { site, story } from '../fixtures';
import { startTestBlobs, type TestBlobs } from '../blobs-server';

let blobs: TestBlobs;
beforeEach(async () => {
  blobs = await startTestBlobs();
});
afterEach(() => blobs.stop());

describe('netlifyBlobsSource', () => {
  it('serves the stories from the index, with versioned image addresses', async () => {
    const index = buildIndex([story()], { 'a/cover.jpg': 'abcdef0123456789' }, 'now');
    await blobs.store.setJSON(INDEX_KEY, index);
    const src = netlifyBlobsSource(() => blobs.store, site);
    const [s] = await src.listStories();
    expect(s?.cover.src).toBe('/m/abcdef0123456789/a/cover.jpg');
    expect(await src.getSite()).toBe(site);
  });

  it('fails loudly when nothing was uploaded yet', async () => {
    const src = netlifyBlobsSource(() => blobs.store, site);
    await expect(src.listStories()).rejects.toThrow(/No stories in Netlify Blobs yet/);
    expect(await readIndex(blobs.store)).toBeNull();
  });

  it('rejects a damaged index', async () => {
    await blobs.store.setJSON(INDEX_KEY, { hello: 'world' });
    await expect(readIndex(blobs.store)).rejects.toThrow(/damaged/);
  });
});

describe('readMedia', () => {
  it('returns the image, its type, and whether it is the version asked for', async () => {
    const bytes = new Uint8Array([1, 2, 3]).buffer;
    await blobs.store.set(mediaBlobKey('a/cover.jpg'), bytes, {
      metadata: { hash: 'abcdef0123456789', contentType: 'image/jpeg' },
    });
    const hit = await readMedia(blobs.store, 'a/cover.jpg', 'abcdef0123456789');
    expect(hit?.contentType).toBe('image/jpeg');
    expect(hit?.current).toBe(true);
    expect(new Uint8Array(hit?.body as ArrayBuffer)).toEqual(new Uint8Array([1, 2, 3]));
    expect((await readMedia(blobs.store, 'a/cover.jpg', '0000000000000000'))?.current).toBe(false);
  });

  it('returns null for a missing image and a safe type when metadata is missing', async () => {
    expect(await readMedia(blobs.store, 'a/none.jpg', 'abcdef0123456789')).toBeNull();
    await blobs.store.set(mediaBlobKey('a/raw.jpg'), 'x');
    expect((await readMedia(blobs.store, 'a/raw.jpg', 'abcdef0123456789'))?.contentType).toBe(
      'application/octet-stream',
    );
  });
});
