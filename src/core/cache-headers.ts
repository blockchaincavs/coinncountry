// Caching rules (added by src/middleware.ts and the image route).
//
// Pages are never cached: every reload renders fresh from the latest stories, so a new or edited
// story shows up right away, with no cache to clear. Images are the one thing cached, and only at
// versioned addresses (see src/core/media.ts), so a changed image always gets a new address.

/** Pages: browsers and the Netlify CDN always ask the server again. */
export const PAGE_CACHE_HEADERS: Readonly<Record<string, string>> = {
  'Cache-Control': 'no-cache',
  'Netlify-CDN-Cache-Control': 'no-store',
};

/** An image at a versioned address: keep it for a year (its address changes when it changes). */
export const IMMUTABLE_CACHE_HEADERS: Readonly<Record<string, string>> = {
  'Cache-Control': 'public, max-age=31536000, immutable',
  'Netlify-CDN-Cache-Control': 'public, durable, max-age=31536000, immutable',
};

/** Adds the page caching rules, unless the response already set its own (like the image route). */
export function addPageCacheHeaders(headers: Headers): void {
  if (headers.has('Cache-Control')) return;
  for (const [name, value] of Object.entries(PAGE_CACHE_HEADERS)) headers.set(name, value);
}
