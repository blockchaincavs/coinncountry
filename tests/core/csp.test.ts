import { addNonce, hasNonce, nonceFromBytes, pageCsp } from '../../src/core/csp';
import { BASE_CSP } from '../../src/core/security-headers';

const N = 'AAECAwQFBgcICQoLDA0ODxAR';

describe('nonceFromBytes', () => {
  it('base64-encodes the bytes', () => {
    expect(nonceFromBytes(Uint8Array.from({ length: 18 }, (_, i) => i))).toBe(N);
  });
  it('refuses fewer than 16 bytes', () => {
    expect(() => nonceFromBytes(new Uint8Array(15))).toThrow(/16/);
  });
});

describe('pageCsp', () => {
  it("matches Google's supported AdSense policy when ads are on", () => {
    expect(pageCsp(N, true)).toBe(
      `script-src 'nonce-${N}' 'unsafe-inline' 'unsafe-eval' 'strict-dynamic' https: http:; ${BASE_CSP}`,
    );
  });
  it('drops eval and plain http when ads are off', () => {
    const csp = pageCsp(N, false);
    expect(csp).toContain(`'nonce-${N}'`);
    expect(csp).toContain("'strict-dynamic'");
    expect(csp).not.toMatch(/unsafe-eval|http:/);
  });
  it('keeps the base rules (framing, base, objects, forms)', () => {
    expect(pageCsp(N, false)).toContain("frame-ancestors 'self'");
  });
  it('rejects a nonce that could break the header', () => {
    expect(() => pageCsp("x'; script-src *", true)).toThrow('Bad nonce');
  });
});

describe('addNonce', () => {
  it('adds the nonce to every script tag', () => {
    const html =
      '<script>a()</script><script type="module" src="/x.js"></script>\n<SCRIPT\ntype="application/ld+json">{}</SCRIPT>';
    const out = addNonce(html, N);
    expect(out.match(new RegExp(`nonce="${N}"`, 'g'))).toHaveLength(3);
    expect(out).toContain(`<script nonce="${N}">a()</script>`);
    expect(out).toContain(`<script nonce="${N}" type="module" src="/x.js">`);
  });
  it('leaves a script that already has a nonce alone', () => {
    const html = '<script async nonce="old" src="/a.js"></script>';
    expect(addNonce(html, N)).toBe(html);
  });
  it("doesn't touch closing tags or look-alike tags", () => {
    const html = '<scripts></scripts><scripty>x</scripty><p>&lt;script&gt;</p>';
    expect(addNonce(html, N)).toBe(html);
  });
  it('rejects a bad nonce', () => {
    expect(() => addNonce('<script></script>', '"><img>')).toThrow('Bad nonce');
  });
});

describe('hasNonce', () => {
  it('is true only for a CSP that already carries a nonce', () => {
    expect(hasNonce(pageCsp(N, false))).toBe(true);
    expect(hasNonce(BASE_CSP)).toBe(false);
    expect(hasNonce(null)).toBe(false);
  });
});
