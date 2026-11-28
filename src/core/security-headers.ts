/**
 * Security headers sent with every page (added by src/middleware.ts).
 * These are the basic ones. A stricter Content-Security-Policy that lists allowed scripts comes
 * with AdSense, since the ad code loads scripts from Google's servers.
 */
export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  // Other sites can't show our pages inside a frame (stops click-jacking tricks).
  'Content-Security-Policy':
    "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; form-action 'self'",
  'X-Frame-Options': 'SAMEORIGIN',
  // Browsers must trust our file types instead of guessing them.
  'X-Content-Type-Options': 'nosniff',
  // Other sites only see our domain, not the full page address, when a reader clicks out.
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  // The site never needs the camera, microphone or location.
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  // Always use https (only takes effect once the site is served over https).
  'Strict-Transport-Security': 'max-age=31536000',
};

/** Adds the security headers, keeping any a page already set itself. */
export function addSecurityHeaders(headers: Headers): void {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    if (!headers.has(name)) headers.set(name, value);
  }
}
