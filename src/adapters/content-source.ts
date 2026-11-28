// Where stories and site settings come from. Pages only use this interface.
// Two implementations: Netlify Blobs on the live site (netlify-blobs.ts) and the local JSON folders
// on your computer (json-files.ts). site-data.ts picks one.
import type { SiteSettings, Story } from '../core/types';

export interface ContentSource {
  /** Every story, including drafts. Sorting and filtering happen in src/core/stories.ts. */
  listStories(): Promise<Story[]>;
  getSite(): Promise<SiteSettings>;
}
