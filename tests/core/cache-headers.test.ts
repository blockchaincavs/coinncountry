import {
  addPageCacheHeaders,
  IMMUTABLE_CACHE_HEADERS,
  PAGE_CACHE_HEADERS,
} from '../../src/core/cache-headers';

describe('addPageCacheHeaders', () => {
  it('tells browsers and the Netlify CDN never to keep a page', () => {
    const h = new Headers();
    addPageCacheHeaders(h);
    expect(h.get('Cache-Control')).toBe('no-cache');
    expect(h.get('Netlify-CDN-Cache-Control')).toBe('no-store');
    expect(Object.keys(PAGE_CACHE_HEADERS)).toHaveLength(2);
  });
  it('keeps a response that set its own caching (the image route)', () => {
    const h = new Headers(IMMUTABLE_CACHE_HEADERS);
    addPageCacheHeaders(h);
    expect(h.get('Cache-Control')).toBe('public, max-age=31536000, immutable');
    expect(h.get('Netlify-CDN-Cache-Control')).toContain('durable');
  });
});
