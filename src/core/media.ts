// Pure rules for story images: where they live, their versioned web addresses, and resized copies.
//
// A story names its images as "/media/<folder>/<file>" (for example /media/ponzi-61-dollars/cover.jpg).
// On your computer that is a file in public/media/. On Netlify the same image lives in Netlify Blobs
// under "media/<folder>/<file>", and pages link to it as "/m/<version>/<folder>/<file>", where the
// version is a fingerprint of the image's bytes. A changed image gets a new address, so browsers
// and the Netlify CDN can keep each copy forever and a reload still always shows the newest image.
import type { Story } from './types';

/** Image file types the site accepts, by extension. */
const CONTENT_TYPES: Readonly<Record<string, string>> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
  gif: 'image/gif',
};

const FOLDER = '[a-z0-9]+(?:-[a-z0-9]+)*';
const FILE = '[A-Za-z0-9](?:[A-Za-z0-9_-]|\\.(?!\\.))*\\.[A-Za-z0-9]+';
const KEY = new RegExp(`^${FOLDER}/${FILE}$`);
const VERSION = /^[a-f0-9]{8,64}$/;

/** Image key -> version fingerprint, for every image the live site knows about. */
export type MediaVersions = Readonly<Record<string, string>>;

/** The MIME type for an image file name, or undefined if it isn't an accepted image type. */
export function contentTypeFor(fileName: string): string | undefined {
  const dot = fileName.lastIndexOf('.');
  return dot < 0 ? undefined : CONTENT_TYPES[fileName.slice(dot + 1).toLowerCase()];
}

/** "/media/ponzi/cover.jpg" -> "ponzi/cover.jpg". Undefined for anything else (other folders, "..", odd names). */
export function mediaKey(src: string): string | undefined {
  if (!src.startsWith('/media/')) return undefined;
  const key = src.slice('/media/'.length);
  return KEY.test(key) && contentTypeFor(key) ? key : undefined;
}

/** Every image a story uses (cover, Short covers, timeline pictures), once each, in that order. */
export function storyImagePaths(story: Story): string[] {
  const all = [
    story.cover.src,
    ...(story.shorts ?? []).map((s) => s.cover),
    ...(story.timeline ?? []).map((t) => t.image ?? ''),
  ];
  return [...new Set(all.filter(Boolean))];
}

/** The versioned address for an image, or the address unchanged if there's no version for it. */
export function versionedSrc(src: string, versions: MediaVersions): string {
  const key = mediaKey(src);
  const version = key ? versions[key] : undefined;
  return key && version ? `/m/${version}/${key}` : src;
}

/** A copy of the story with every image address swapped for its versioned address. */
export function withMediaVersions(story: Story, versions: MediaVersions): Story {
  const v = (src: string) => versionedSrc(src, versions);
  return {
    ...story,
    cover: { ...story.cover, src: v(story.cover.src) },
    ...(story.shorts && { shorts: story.shorts.map((s) => ({ ...s, cover: v(s.cover) })) }),
    ...(story.timeline && {
      timeline: story.timeline.map((t) => (t.image ? { ...t, image: v(t.image) } : t)),
    }),
  };
}

/** Reads the parts of a "/m/<version>/<folder>/<file>" address. Undefined if they aren't valid. */
export function parseVersionedPath(
  version: string | undefined,
  path: string | undefined,
): { version: string; key: string } | undefined {
  if (!version || !path || !VERSION.test(version)) return undefined;
  const key = mediaKey(`/media/${path}`);
  return key ? { version, key } : undefined;
}

/** Widths (in pixels) the Image CDN makes of each picture. The browser picks the smallest that fits. */
export const IMAGE_WIDTHS = [480, 800, 1200, 1600] as const;

/** A Netlify Image CDN address for the picture at `src`, resized to `width` pixels wide. */
export function imageCdnUrl(src: string, width: number): string {
  return `/.netlify/images?url=${encodeURIComponent(src)}&w=${width}`;
}

/**
 * The src and srcset for an <img>. With the Image CDN on, phones get a small copy and big screens
 * a large one, in the best format the browser supports. Without it (on your computer), the original.
 */
export function responsiveImage(
  src: string,
  useCdn: boolean,
  widths: readonly number[] = IMAGE_WIDTHS,
): { src: string; srcset?: string } {
  const largest = widths[widths.length - 1];
  if (!useCdn || !src.startsWith('/') || largest === undefined) return { src };
  return {
    src: imageCdnUrl(src, largest),
    srcset: widths.map((w) => `${imageCdnUrl(src, w)} ${w}w`).join(', '),
  };
}
