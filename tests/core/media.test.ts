import {
  contentTypeFor,
  imageCdnUrl,
  mediaKey,
  parseVersionedPath,
  responsiveImage,
  storyImagePaths,
  versionedSrc,
  withMediaVersions,
} from '../../src/core/media';
import { story } from '../fixtures';

describe('contentTypeFor', () => {
  it('knows the accepted image types, in any letter case', () => {
    expect(contentTypeFor('a.jpg')).toBe('image/jpeg');
    expect(contentTypeFor('a.JPEG')).toBe('image/jpeg');
    expect(contentTypeFor('a.png')).toBe('image/png');
    expect(contentTypeFor('a.webp')).toBe('image/webp');
    expect(contentTypeFor('a.avif')).toBe('image/avif');
    expect(contentTypeFor('a.gif')).toBe('image/gif');
  });
  it('rejects other types and names without an extension', () => {
    expect(contentTypeFor('a.svg')).toBeUndefined();
    expect(contentTypeFor('a.mp4')).toBeUndefined();
    expect(contentTypeFor('noext')).toBeUndefined();
  });
});

describe('mediaKey', () => {
  it('turns a /media/<folder>/<file> address into a storage key', () => {
    expect(mediaKey('/media/ponzi-61-dollars/cover.jpg')).toBe('ponzi-61-dollars/cover.jpg');
    expect(mediaKey('/media/a/timeline-1907.v2.png')).toBe('a/timeline-1907.v2.png');
  });
  it('rejects anything that could escape the folder or is not an image', () => {
    for (const bad of [
      '/media/logo.png',
      '/media/a/../b.jpg',
      '/media/a/..jpg',
      '/media/A/cover.jpg',
      '/media/a/b/c.jpg',
      '/media/a/.hidden.jpg',
      '/media/a/clip.mp4',
      '/other/a/b.jpg',
      'https://example.com/media/a/b.jpg',
      '',
    ]) {
      expect(mediaKey(bad)).toBeUndefined();
    }
  });
});

describe('storyImagePaths', () => {
  it('lists the cover, Short covers and timeline pictures once each', () => {
    const s = story({
      cover: { src: '/media/a/cover.jpg', alt: 'A' },
      shorts: [
        { title: 'S1', cover: '/media/a/s1.jpg' },
        { title: 'S2', cover: '/media/a/cover.jpg' },
      ],
      timeline: [
        { year: 1900, label: 'L' },
        { year: 1901, label: 'M', image: '' },
        { year: 1902, label: 'N', image: '/media/a/t.jpg' },
      ],
    });
    expect(storyImagePaths(s)).toEqual(['/media/a/cover.jpg', '/media/a/s1.jpg', '/media/a/t.jpg']);
  });
  it('works for a story with only a cover', () => {
    expect(storyImagePaths(story())).toEqual(['/media/a/cover.jpg']);
  });
});

describe('versionedSrc and withMediaVersions', () => {
  const versions = { 'a/cover.jpg': 'abcdef0123456789', 'a/t.jpg': '0123456789abcdef' };

  it('swaps in the versioned address when the image has a version', () => {
    expect(versionedSrc('/media/a/cover.jpg', versions)).toBe('/m/abcdef0123456789/a/cover.jpg');
  });
  it('leaves other addresses alone', () => {
    expect(versionedSrc('/media/a/none.jpg', versions)).toBe('/media/a/none.jpg');
    expect(versionedSrc('/media/logo.png', versions)).toBe('/media/logo.png');
    expect(versionedSrc('https://x.com/a.jpg', versions)).toBe('https://x.com/a.jpg');
  });
  it('rewrites every image in a story without changing the original', () => {
    const s = story({
      shorts: [{ title: 'S', cover: '/media/a/cover.jpg' }],
      timeline: [
        { year: 1, label: 'L', image: '/media/a/t.jpg' },
        { year: 2, label: 'M' },
      ],
    });
    const out = withMediaVersions(s, versions);
    expect(out.cover.src).toBe('/m/abcdef0123456789/a/cover.jpg');
    expect(out.shorts?.[0]?.cover).toBe('/m/abcdef0123456789/a/cover.jpg');
    expect(out.timeline?.[0]?.image).toBe('/m/0123456789abcdef/a/t.jpg');
    expect(out.timeline?.[1]).toEqual({ year: 2, label: 'M' });
    expect(s.cover.src).toBe('/media/a/cover.jpg');
  });
  it('adds no empty shorts or timeline to a story that has none', () => {
    const out = withMediaVersions(story(), versions);
    expect('shorts' in out).toBe(false);
    expect('timeline' in out).toBe(false);
  });
});

describe('parseVersionedPath', () => {
  it('reads a valid version and image key', () => {
    expect(parseVersionedPath('abcdef0123456789', 'a/cover.jpg')).toEqual({
      version: 'abcdef0123456789',
      key: 'a/cover.jpg',
    });
  });
  it('rejects missing parts, bad versions and unsafe paths', () => {
    expect(parseVersionedPath(undefined, 'a/cover.jpg')).toBeUndefined();
    expect(parseVersionedPath('abcdef0123456789', undefined)).toBeUndefined();
    expect(parseVersionedPath('NOT-HEX!', 'a/cover.jpg')).toBeUndefined();
    expect(parseVersionedPath('abc', 'a/cover.jpg')).toBeUndefined();
    expect(parseVersionedPath('abcdef0123456789', 'a/../b/c.jpg')).toBeUndefined();
  });
});

describe('responsiveImage', () => {
  it('returns the original address when the Image CDN is off', () => {
    expect(responsiveImage('/media/a/cover.jpg', false)).toEqual({ src: '/media/a/cover.jpg' });
  });
  it('builds a resized src and srcset when it is on', () => {
    const out = responsiveImage('/m/abc/a/cover.jpg', true, [400, 800]);
    expect(out.src).toBe(imageCdnUrl('/m/abc/a/cover.jpg', 800));
    expect(out.src).toBe('/.netlify/images?url=%2Fm%2Fabc%2Fa%2Fcover.jpg&w=800');
    expect(out.srcset).toBe(
      '/.netlify/images?url=%2Fm%2Fabc%2Fa%2Fcover.jpg&w=400 400w, /.netlify/images?url=%2Fm%2Fabc%2Fa%2Fcover.jpg&w=800 800w',
    );
  });
  it('uses the default widths', () => {
    expect(responsiveImage('/m/abc/a/c.jpg', true).srcset?.split(', ')).toHaveLength(4);
  });
  it('leaves full web addresses and empty width lists alone', () => {
    expect(responsiveImage('https://x.com/a.jpg', true)).toEqual({ src: 'https://x.com/a.jpg' });
    expect(responsiveImage('/m/abc/a/c.jpg', true, [])).toEqual({ src: '/m/abc/a/c.jpg' });
  });
});
