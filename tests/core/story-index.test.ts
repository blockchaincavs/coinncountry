import { buildIndex, parseIndex } from '../../src/core/story-index';
import { story } from '../fixtures';

const at = '2026-11-28T12:00:00.000Z';

describe('buildIndex', () => {
  it('lists stories A to Z with the versions of the images they use', () => {
    const b = story({ slug: 'b', cover: { src: '/media/b/cover.jpg', alt: 'B' } });
    const a = story({
      slug: 'a',
      cover: { src: '/media/a/cover.jpg', alt: 'A' },
      shorts: [{ title: 'S', cover: 'https://img.example.com/s.jpg' }],
    });
    const index = buildIndex(
      [b, a],
      { 'a/cover.jpg': 'aaa', 'b/cover.jpg': 'bbb', 'old/x.jpg': 'zzz' },
      at,
    );
    expect(index).toEqual({
      schema: 1,
      updatedAt: at,
      stories: [a, b],
      media: { 'a/cover.jpg': 'aaa', 'b/cover.jpg': 'bbb' },
    });
  });

  it('refuses to build when an image was never uploaded', () => {
    expect(() => buildIndex([story()], {}, at)).toThrow(
      /Images not uploaded yet:\n {2}a-story: \/media\/a\/cover.jpg/,
    );
  });

  it('builds an empty index', () => {
    expect(buildIndex([], {}, at)).toEqual({ schema: 1, updatedAt: at, stories: [], media: {} });
  });
});

describe('parseIndex', () => {
  it('accepts a real index', () => {
    const index = buildIndex([], {}, at);
    expect(parseIndex(JSON.parse(JSON.stringify(index)))).toEqual(index);
  });
  it('rejects anything else', () => {
    for (const bad of [
      null,
      'text',
      {},
      { schema: 2, updatedAt: at, stories: [], media: {} },
      { schema: 1, updatedAt: 5, stories: [], media: {} },
      { schema: 1, updatedAt: at, stories: {}, media: {} },
      { schema: 1, updatedAt: at, stories: [] },
      { schema: 1, updatedAt: at, stories: [], media: null },
    ]) {
      expect(() => parseIndex(bad)).toThrow(/damaged/);
    }
  });
});
