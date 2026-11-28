// The one place pages get their data from. Picks the content source and applies the core rules.
//
// On Netlify, stories and images come from Netlify Blobs (uploaded with `npm run -s stories:upload`).
// On your computer, they come from content/stories/ and public/media/ (fill them with
// `npm run -s stories:pull`, or write a new story there). astro.config.mjs sets ON_NETLIFY at build time.
import { getStore } from '@netlify/blobs';
import siteSettings from '../content/site.json';
import { jsonFileSource } from './adapters/json-files';
import type { ContentSource } from './adapters/content-source';
import { netlifyBlobsSource, readMedia, STORE_NAME } from './adapters/netlify-blobs';
import { adsConfig, adsTxt, parsePublisherId } from './core/ads';
import { parseVersionedPath, responsiveImage } from './core/media';
import { homeTimeline, publishedStories, topicsOf } from './core/stories';
import type { SiteSettings } from './core/types';

declare const __ON_NETLIFY__: boolean;
/** True in the Netlify build: read Blobs and resize images with the Netlify Image CDN. */
export const ON_NETLIFY: boolean = typeof __ON_NETLIFY__ !== 'undefined' && __ON_NETLIFY__;

declare const __DEPLOY_CONTEXT__: string;
declare const __ADSENSE_PUBLISHER_ID__: string;
const DEPLOY_CONTEXT = typeof __DEPLOY_CONTEXT__ !== 'undefined' ? __DEPLOY_CONTEXT__ : 'dev';
const PUBLISHER_ID =
  typeof __ADSENSE_PUBLISHER_ID__ !== 'undefined' ? __ADSENSE_PUBLISHER_ID__ : '';

/** Ads on or off, and what each ad slot shows (rules in src/core/ads.ts). */
export const ADS = adsConfig({
  publisherId: PUBLISHER_ID,
  units: (siteSettings as { adUnits?: unknown }).adUnits,
  placeholders: siteSettings.showAdPlaceholders,
  context: DEPLOY_CONTEXT,
});

/** The /ads.txt file, or null until the AdSense publisher ID is set. */
export const ADS_TXT = adsTxt(parsePublisherId(PUBLISHER_ID));

const blobStore = () => getStore(STORE_NAME);

const source: ContentSource = ON_NETLIFY
  ? netlifyBlobsSource(blobStore, siteSettings as SiteSettings)
  : jsonFileSource(process.cwd());

/** Everything a page needs: settings, published stories (newest first) and topics. */
export async function loadSiteData(src: ContentSource = source) {
  const [site, all] = await Promise.all([src.getSite(), src.listStories()]);
  const stories = publishedStories(all);
  return { site, stories, topics: topicsOf(stories), timeline: homeTimeline(stories) };
}

/** src and srcset for an <img>: resized copies on Netlify, the original on your computer. */
export function image(src: string, widths?: readonly number[]) {
  return responsiveImage(src, ON_NETLIFY, widths);
}

/** One image for the /m/<version>/<folder>/<file> route, or null (on your computer there are none). */
export async function loadMedia(version: string | undefined, path: string | undefined) {
  const parsed = parseVersionedPath(version, path);
  if (!ON_NETLIFY || !parsed) return null;
  return readMedia(blobStore(), parsed.key, parsed.version);
}
