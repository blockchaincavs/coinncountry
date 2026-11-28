// Runs on every page request: adds the security headers from src/core/security-headers.ts.
import { defineMiddleware } from 'astro:middleware';
import { addSecurityHeaders } from './core/security-headers';

export const onRequest = defineMiddleware(async (_context, next) => {
  const response = await next();
  addSecurityHeaders(response.headers);
  return response;
});
