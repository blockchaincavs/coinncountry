// The story index: one Netlify Blob holding every story plus each image's version, so a page
// needs a single read. The upload script rebuilds it after every change; pages only read it.
import { mediaKey, storyImagePaths, type MediaVersions } from './media';
import type { Story } from './types';

export interface StoryIndex {
  /** Bumped if the index's shape ever changes. */
  schema: 1;
  /** When the index was last rebuilt (ISO time, passed in by the caller). */
  updatedAt: string;
  /** Every story, drafts included, by slug (A to Z). Pages filter and sort them in src/core/stories.ts. */
  stories: Story[];
  /** Image key ("ponzi/cover.jpg") -> version fingerprint, for each image a story uses. */
  media: Record<string, string>;
}

/**
 * Builds the index. Throws if a story uses an image that has no version (it was never uploaded),
 * so the live site never points at a missing picture.
 */
export function buildIndex(
  stories: Story[],
  versions: MediaVersions,
  updatedAt: string,
): StoryIndex {
  const media: Record<string, string> = {};
  const missing: string[] = [];
  for (const story of stories) {
    for (const src of storyImagePaths(story)) {
      const key = mediaKey(src);
      if (!key) continue; // a full https:// address: nothing to store
      const version = versions[key];
      if (version) media[key] = version;
      else missing.push(`${story.slug}: ${src}`);
    }
  }
  if (missing.length) throw new Error(`Images not uploaded yet:\n  ${missing.join('\n  ')}`);
  const sorted = [...stories].sort((a, b) => a.slug.localeCompare(b.slug));
  return { schema: 1, updatedAt, stories: sorted, media };
}

/** Checks that stored data really is an index. Throws a plain message if not. */
export function parseIndex(data: unknown): StoryIndex {
  const d = data as Partial<StoryIndex> | null;
  if (
    !d ||
    d.schema !== 1 ||
    typeof d.updatedAt !== 'string' ||
    !Array.isArray(d.stories) ||
    typeof d.media !== 'object' ||
    d.media === null
  ) {
    throw new Error('The story index in Netlify Blobs is damaged. Run the upload script again.');
  }
  return d as StoryIndex;
}
