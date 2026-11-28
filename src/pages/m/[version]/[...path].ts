// Story images on the live site: /m/<version>/<folder>/<file>, read from Netlify Blobs.
// The version is a fingerprint of the image, so each address always means the same picture and
// browsers and the Netlify CDN may keep it for a year. If the image changed since the page was
// made, the newest copy is sent without long caching (the next page load links the new version).
import type { APIRoute } from 'astro';
import { IMMUTABLE_CACHE_HEADERS } from '../../../core/cache-headers';
import { loadMedia } from '../../../site-data';

export const GET: APIRoute = async ({ params }) => {
  const file = await loadMedia(params.version, params.path);
  if (!file)
    return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  return new Response(file.body, {
    headers: {
      'Content-Type': file.contentType,
      ...(file.current ? IMMUTABLE_CACHE_HEADERS : { 'Cache-Control': 'no-store' }),
    },
  });
};
