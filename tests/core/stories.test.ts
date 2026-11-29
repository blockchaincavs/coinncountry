import {
  adBreaks,
  homeTimeline,
  pickLead,
  publishedStories,
  readNext,
  shortsRow,
  pagedList,
  shownCount,
  STORIES_PER_AD,
  STORIES_PER_PAGE,
  timelineWindow,
  HOME_TIMELINE_SIZE,
  topicsOf,
  withAds,
} from '../../src/core/stories';
import { story } from '../fixtures';

describe('publishedStories', () => {
  it('drops drafts and sorts newest first', () => {
    const out = publishedStories([
      story({ slug: 'old', publishedAt: '2026-01-01' }),
      story({ slug: 'draft', status: 'draft', publishedAt: '2027-01-01' }),
      story({ slug: 'new', publishedAt: '2026-12-01' }),
    ]);
    expect(out.map((s) => s.slug)).toEqual(['new', 'old']);
  });

  it('puts a featured story first on the same day, then sorts by title', () => {
    const out = publishedStories([
      story({ slug: 'b', title: 'B' }),
      story({ slug: 'f', title: 'Z', featured: true }),
      story({ slug: 'a', title: 'A' }),
    ]);
    expect(out.map((s) => s.slug)).toEqual(['f', 'a', 'b']);
  });

  it('handles an empty list', () => {
    expect(publishedStories([])).toEqual([]);
  });
});

describe('pickLead', () => {
  it('prefers a featured story from the newest day', () => {
    const f = story({ slug: 'f', featured: true });
    expect(pickLead([story(), f])).toBe(f);
  });
  it('ignores a featured story once a newer day has stories', () => {
    const newer = story({ slug: 'newer', publishedAt: '2026-11-28' });
    const oldFeatured = story({ slug: 'old', publishedAt: '2026-11-27', featured: true });
    expect(pickLead([newer, oldFeatured])).toBe(newer);
  });
  it('falls back to the first story, or undefined when empty', () => {
    const first = story({ slug: 'first' });
    expect(pickLead([first, story()])).toBe(first);
    expect(pickLead([])).toBeUndefined();
  });
});

describe('topicsOf', () => {
  it('lists each topic once, in first-seen order, with counts', () => {
    const t = topicsOf([
      story({ topic: { name: 'AI', slug: 'ai' } }),
      story({ topic: { name: 'Money', slug: 'money' } }),
      story({ topic: { name: 'AI', slug: 'ai' } }),
    ]);
    expect(t).toEqual([
      { name: 'AI', slug: 'ai', count: 2 },
      { name: 'Money', slug: 'money', count: 1 },
    ]);
  });
});

describe('homeTimeline', () => {
  it('keeps only "home" years from all stories, oldest first', () => {
    const a = story({
      slug: 'a',
      timeline: [
        { year: 1926, label: 'x', home: true },
        { year: 1927, label: 'y' },
      ],
    });
    const b = story({ slug: 'b', timeline: [{ year: 1770, label: 'z', home: true }] });
    const c = story({ slug: 'c' }); // no timeline at all
    const out = homeTimeline([a, b, c]);
    expect(out.map((t) => [t.year, t.story.slug])).toEqual([
      [1770, 'b'],
      [1926, 'a'],
    ]);
  });
});

describe('shortsRow', () => {
  const s = (n: string) => ({ title: n, cover: `/${n}.jpg` });
  it('takes one Short from each story in turn, up to the max', () => {
    const a = story({ slug: 'a', shorts: [s('a1'), s('a2'), s('a3')] });
    const b = story({ slug: 'b', shorts: [s('b1')] });
    const c = story({ slug: 'c' });
    expect(shortsRow([a, b, c], 4).map((x) => x.short.title)).toEqual(['a1', 'b1', 'a2', 'a3']);
    expect(shortsRow([a, b], 2).map((x) => x.short.title)).toEqual(['a1', 'b1']);
  });
  it('returns nothing when no story has Shorts', () => {
    expect(shortsRow([story()])).toEqual([]);
    expect(shortsRow([])).toEqual([]);
  });
});

describe('readNext', () => {
  it('skips the current story and limits the count', () => {
    const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((slug) => story({ slug }));
    expect(readNext([a!, b!, c!, d!], b!).map((s) => s.slug)).toEqual(['a', 'c']);
  });
});

describe('adBreaks', () => {
  it('places ads after chapters 1 and 3, never after the last chapter', () => {
    expect([...adBreaks(6)]).toEqual([0, 2]);
    expect([...adBreaks(3)]).toEqual([0]);
    expect([...adBreaks(1)]).toEqual([]);
  });
});

describe('withAds', () => {
  const shape = (n: number, every?: number) =>
    withAds(
      Array.from({ length: n }, (_, i) => i + 1),
      every,
    )
      .map((x) => (x.kind === 'ad' ? `ad${x.n}` : String(x.item)))
      .join(',');

  it('puts an ad after every 3rd story by default', () => {
    expect(STORIES_PER_AD).toBe(3);
    expect(shape(8)).toBe('1,2,3,ad1,4,5,6,ad2,7,8');
  });
  it('never ends the list with an ad', () => {
    expect(shape(6)).toBe('1,2,3,ad1,4,5,6');
    expect(shape(3)).toBe('1,2,3');
  });
  it('adds no ad to short or empty lists', () => {
    expect(shape(2)).toBe('1,2');
    expect(shape(0)).toBe('');
  });
  it('accepts another spacing and treats bad values as 1', () => {
    expect(shape(9, 4)).toBe('1,2,3,4,ad1,5,6,7,8,ad2,9');
    expect(shape(3, 0)).toBe('1,ad1,2,ad2,3');
  });
});

describe('shownCount', () => {
  it('shows 9 stories at first', () => {
    expect(STORIES_PER_PAGE).toBe(9);
    expect(STORIES_PER_PAGE % STORIES_PER_AD).toBe(0);
    expect(shownCount(null, 30)).toBe(9);
    expect(shownCount(undefined, 30)).toBe(9);
  });
  it('shows the whole list when it is short', () => {
    expect(shownCount(null, 8)).toBe(8);
    expect(shownCount('18', 8)).toBe(8);
    expect(shownCount(null, 0)).toBe(0);
  });
  it('reads ?show= and rounds up to a whole page', () => {
    expect(shownCount('18', 30)).toBe(18);
    expect(shownCount('10', 30)).toBe(18);
    expect(shownCount('27', 20)).toBe(20);
  });
  it('treats bad ?show= values as one page', () => {
    for (const bad of ['', 'abc', '-5', '0', '3', 'Infinity', '1e999'])
      expect(shownCount(bad, 30)).toBe(9);
  });
  it('accepts another page size and treats bad values as 1', () => {
    expect(shownCount('5', 30, 4)).toBe(8);
    expect(shownCount(null, 30, 0)).toBe(1);
  });
});

describe('pagedList', () => {
  const shape = (n: number, shown: number, every?: number) =>
    pagedList(
      Array.from({ length: n }, (_, i) => i + 1),
      shown,
      every,
    )
      .map((x) => (x.kind === 'ad' ? `ad${x.n}` : String(x.item)) + (x.hidden ? '-' : ''))
      .join(',');

  it('hides stories after the shown count, and the ads below them', () => {
    expect(shape(11, 9)).toBe('1,2,3,ad1,4,5,6,ad2,7,8,9,ad3-,10-,11-');
  });
  it('shows ads evenly once more stories are revealed', () => {
    expect(shape(11, 11)).toBe('1,2,3,ad1,4,5,6,ad2,7,8,9,ad3,10,11');
  });
  it('hides nothing when everything fits', () => {
    expect(shape(8, 8)).toBe('1,2,3,ad1,4,5,6,ad2,7,8');
    expect(shape(0, 0)).toBe('');
  });
  it('accepts another ad spacing and treats bad values as 1', () => {
    expect(shape(5, 2, 2)).toBe('1,2,ad1-,3-,4-,ad2-,5-');
    expect(shape(3, 2, 0)).toBe('1,ad1,2,ad2-,3-');
  });
});

describe('timelineWindow', () => {
  const years = [1770, 1800, 1850, 1900, 1950, 2000].map((year) => ({ year }));
  const pick = (rng: number, size = 3) =>
    timelineWindow(years, size, () => rng).map((t) => t.year);

  it('shows two rows of four on the homepage', () => {
    expect(HOME_TIMELINE_SIZE).toBe(8);
  });

  it('returns everything when there are no more entries than fit', () => {
    expect(pick(0.5, 6)).toEqual([1770, 1800, 1850, 1900, 1950, 2000]);
    expect(pick(0.5, 10)).toHaveLength(6);
    expect(timelineWindow([], 8, () => 0)).toEqual([]);
  });

  it('starts at the entry the random number lands on', () => {
    expect(pick(0)).toEqual([1770, 1800, 1850]);
    expect(pick(0.5)).toEqual([1900, 1950, 2000]);
  });

  it('loops back to the oldest years and keeps the result in year order', () => {
    expect(pick(0.84)).toEqual([1770, 1800, 2000]);
    expect(pick(0.999)).toEqual([1770, 1800, 2000]);
  });

  it('copes with an rng that returns exactly 1', () => {
    expect(pick(1)).toEqual([1770, 1800, 2000]);
  });

  it('gives every entry an equal number of starting points', () => {
    const seen = new Map<number, number>();
    for (let i = 0; i < years.length; i++) {
      for (const t of timelineWindow(years, 3, () => i / years.length)) {
        seen.set(t.year, (seen.get(t.year) ?? 0) + 1);
      }
    }
    expect([...seen.values()]).toEqual([3, 3, 3, 3, 3, 3]);
  });
});
