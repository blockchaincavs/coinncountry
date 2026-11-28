import { addSecurityHeaders, SECURITY_HEADERS } from '../../src/core/security-headers';

describe('addSecurityHeaders', () => {
  it('adds every security header', () => {
    const h = new Headers();
    addSecurityHeaders(h);
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) expect(h.get(name)).toBe(value);
  });
  it('blocks framing by other sites', () => {
    expect(SECURITY_HEADERS['X-Frame-Options']).toBe('SAMEORIGIN');
    expect(SECURITY_HEADERS['Content-Security-Policy']).toContain("frame-ancestors 'self'");
  });
  it('does not restrict scripts yet, so the YouTube player and future ads keep working', () => {
    expect(SECURITY_HEADERS['Content-Security-Policy']).not.toMatch(/script-src|default-src/);
  });
  it('keeps a header a page already set', () => {
    const h = new Headers({ 'Referrer-Policy': 'no-referrer' });
    addSecurityHeaders(h);
    expect(h.get('Referrer-Policy')).toBe('no-referrer');
  });
});
