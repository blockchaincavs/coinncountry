// Reads stories and images from Netlify Blobs: the live site's content source on Netlify.
//
// Everything lives in one site-wide store (STORE_NAME):
//   index.json                 every story plus each image's version (src/core/story-index.ts)
//   stories/<slug>.json        each story, exactly as written (the upload script's source of truth)
//   media/<folder>/<file>      each image, with { hash, contentType } metadata
//   upload.lock                only while an upload rebuilds index.json (src/adapters/upload-lock.ts)
// A page does one read (index.json). The upload script (scripts/stories.ts) writes all three.
import type { Store } from '@netlify/blobs';
import { withMediaVersions } from '../core/media';
import { parseIndex, type StoryIndex } from '../core/story-index';
import type { SiteSettings } from '../core/types';
import type { ContentSource } from './content-source';

export const STORE_NAME = 'site-content';
export const INDEX_KEY = 'index.json';
export const storyKey = (slug: string) => `stories/${slug}.json`;
export const mediaBlobKey = (key: string) => `media/${key}`;

/** Metadata saved with every image blob. */
export type MediaMetadata = {
  hash: string;
  contentType: string;
};

export interface MediaFile {
  body: ArrayBuffer;
  contentType: string;
  /** True when the stored image is the version the address asked for. */
  current: boolean;
}

/** Reads the index. Missing means nothing was uploaded yet, which is an error on the live site. */
export async function readIndex(store: Store): Promise<StoryIndex | null> {
  const data: unknown = await store.get(INDEX_KEY, { type: 'json', consistency: 'strong' });
  return data === null ? null : parseIndex(data);
}

/** Reads one image and its metadata, or null if there's no such image. */
export async function readMedia(
  store: Store,
  key: string,
  version: string,
): Promise<MediaFile | null> {
  const found = await store.getWithMetadata(mediaBlobKey(key), { type: 'arrayBuffer' });
  if (!found) return null;
  const meta = found.metadata as Partial<MediaMetadata>;
  return {
    body: found.data,
    contentType: meta.contentType ?? 'application/octet-stream',
    current: meta.hash === version,
  };
}

/**
 * The live content source. `getStore` is called on each read (not at startup), because Netlify
 * hands the function its Blobs access at request time.
 */
export function netlifyBlobsSource(getStore: () => Store, site: SiteSettings): ContentSource {
  return {
    async listStories() {
      const index = await readIndex(getStore());
      if (!index) {
        throw new Error(
          'No stories in Netlify Blobs yet. Upload them first: npm run -s stories:upload -- --all',
        );
      }
      return index.stories.map((s) => withMediaVersions(s, index.media));
    },
    async getSite() {
      return site;
    },
  };
}
