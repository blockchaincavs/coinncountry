// Runs on every page request: adds the security headers (src/core/security-headers.ts) and the
// "never cache pages" rule (src/core/cache-headers.ts), so a reload always shows the latest stories.
import { defineMiddleware } from 'astro:middleware';
import { addPageCacheHeaders } from './core/cache-headers';
import { addSecurityHeaders } from './core/security-headers';

export const onRequest = defineMiddleware(async (_context, next) => {
  const response = await next();
  addSecurityHeaders(response.headers);
  addPageCacheHeaders(response.headers);
  return response;
});
