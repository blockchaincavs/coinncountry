// The Content-Security-Policy for pages: only scripts carrying this page's secret "nonce" may run.
// It follows the policy Google says the AdSense code supports
// (https://support.google.com/adsense/answer/16283098, checked Nov 28, 2026). 'strict-dynamic' lets a
// trusted script (like AdSense's loader) load the scripts it needs; 'unsafe-inline' and https: are
// only fallbacks for old browsers, which ignore them when they understand nonces.
import { BASE_CSP } from './security-headers';

/** A nonce is base64: letters, digits, + / and = only. */
const NONCE = /^[A-Za-z0-9+/]+={0,2}$/;

/** Turns random bytes (from the caller) into a base64 nonce. */
export function nonceFromBytes(bytes: Uint8Array): string {
  if (bytes.length < 16) throw new Error('A nonce needs at least 16 random bytes.');
  return btoa(String.fromCharCode(...bytes));
}

/** The CSP header for an HTML page. With ads on, it matches Google's supported AdSense policy. */
export function pageCsp(nonce: string, adsOn: boolean): string {
  if (!NONCE.test(nonce)) throw new Error('Bad nonce.');
  const script = adsOn
    ? `script-src 'nonce-${nonce}' 'unsafe-inline' 'unsafe-eval' 'strict-dynamic' https: http:`
    : `script-src 'nonce-${nonce}' 'unsafe-inline' 'strict-dynamic' https:`;
  return `${script}; ${BASE_CSP}`;
}

/** Adds nonce="…" to every <script> tag that doesn't already have one. */
export function addNonce(html: string, nonce: string): string {
  if (!NONCE.test(nonce)) throw new Error('Bad nonce.');
  return html.replace(/<script(?=[\s>])(?![^>]*\snonce=)/gi, `<script nonce="${nonce}"`);
}

/**
 * True when a page's CSP already has a nonce. That happens when a page hands over to another one
 * (like a missing story showing the 404 page): the inner page already got its nonce, and giving it a
 * second one would block its scripts.
 */
export function hasNonce(csp: string | null): boolean {
  return csp !== null && /'nonce-[A-Za-z0-9+/]+={0,2}'/.test(csp);
}
