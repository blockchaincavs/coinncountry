// Runs on every request: adds the security headers (src/core/security-headers.ts) and the
// "never cache pages" rule (src/core/cache-headers.ts), so a reload always shows the latest stories.
// HTML pages also get a fresh random nonce: it's added to every <script> on the page and to the
// Content-Security-Policy, so only the page's own scripts and Google's ad code can run (src/core/csp.ts).
import { defineMiddleware } from 'astro:middleware';
import { addPageCacheHeaders } from './core/cache-headers';
import { addNonce, hasNonce, nonceFromBytes, pageCsp } from './core/csp';
import { addSecurityHeaders } from './core/security-headers';
import { ADS } from './site-data';

export const onRequest = defineMiddleware(async (_context, next) => {
  let response = await next();
  const isPage = response.headers.get('Content-Type')?.startsWith('text/html');
  // A page that handed over to another (Astro.rewrite) already has its nonce: keep it.
  if (isPage && !hasNonce(response.headers.get('Content-Security-Policy'))) {
    const nonce = nonceFromBytes(crypto.getRandomValues(new Uint8Array(18)));
    const headers = new Headers(response.headers);
    headers.delete('Content-Length');
    headers.set('Content-Security-Policy', pageCsp(nonce, ADS.client !== null));
    response = new Response(addNonce(await response.text(), nonce), {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }
  addSecurityHeaders(response.headers);
  addPageCacheHeaders(response.headers);
  return response;
});
