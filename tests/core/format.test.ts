import {
  absoluteUrl,
  dropCap,
  longDate,
  readMinutes,
  shortDate,
  youtubeEmbedUrl,
  youtubeWatchUrl,
  isXPostUrl,
  isYoutubeVideoUrl,
  storyFollowLinks,
} from '../../src/core/format';
import { story } from '../fixtures';

describe('readMinutes', () => {
  it('is at least 1 minute for short text', () => {
    expect(readMinutes(story())).toBe(1);
  });
  it('counts paragraphs, quotes and Then vs now boxes', () => {
    const words = (n: number) => Array(n).fill('word').join(' ');
    const s = story({
      chapters: [
        {
          id: 'c',
          title: 'C',
          blocks: [
            { type: 'p', text: words(230) },
            { type: 'quote', text: words(230) },
            {
              type: 'thenNow',
              then: { label: 'T', text: words(115) },
              now: { label: 'N', text: words(115) },
            },
          ],
        },
      ],
    });
    expect(readMinutes(s)).toBe(3);
  });
});

describe('dates', () => {
  it('formats a calendar date without time zone shifts', () => {
    expect(shortDate('2026-11-27')).toBe('Nov 27, 2026');
    expect(shortDate('2026-01-01')).toBe('Jan 1, 2026');
  });
  it('returns text that is not a YYYY-MM-DD date unchanged', () => {
    expect(shortDate('')).toBe('');
    expect(shortDate('Nov 27')).toBe('Nov 27');
  });
  it('writes the masthead date in US Eastern time', () => {
    // 03:00 UTC on Nov 28 is still Nov 27 in New York.
    expect(longDate(new Date('2026-11-28T03:00:00Z'))).toBe('Friday, November 27, 2026');
    expect(longDate(new Date('2026-11-28T03:00:00Z'), 'Asia/Tokyo')).toBe(
      'Saturday, November 28, 2026',
    );
  });
});

describe('absoluteUrl', () => {
  it('joins a path to the site address', () => {
    expect(absoluteUrl('/media/a.jpg', 'https://coinncountry.com')).toBe(
      'https://coinncountry.com/media/a.jpg',
    );
    expect(absoluteUrl('https://x.com/a', 'https://coinncountry.com')).toBe('https://x.com/a');
  });
});

describe('dropCap', () => {
  it('splits off the first letter', () => {
    expect(dropCap('Not the stores')).toEqual({ first: 'N', rest: 'ot the stores' });
  });
  it('keeps a multi-byte first character whole and handles empty text', () => {
    expect(dropCap('“Quote')).toEqual({ first: '“', rest: 'Quote' });
    expect(dropCap('')).toEqual({ first: '', rest: '' });
  });
});

describe('YouTube links', () => {
  it('builds watch and embed links, encoding the ID', () => {
    expect(youtubeWatchUrl('abc123')).toBe('https://www.youtube.com/watch?v=abc123');
    expect(youtubeWatchUrl(undefined)).toBeUndefined();
    expect(youtubeWatchUrl('')).toBeUndefined();
    expect(youtubeEmbedUrl('a b')).toBe(
      'https://www.youtube-nocookie.com/embed/a%20b?autoplay=1&rel=0',
    );
  });
});

describe('isXPostUrl', () => {
  it('accepts a post on x.com or twitter.com', () => {
    expect(isXPostUrl('https://x.com/coinncountry/status/1862')).toBe(true);
    expect(isXPostUrl('https://twitter.com/coinncountry/status/1862/')).toBe(true);
    expect(isXPostUrl('https://www.x.com/coinncountry/status/1862?s=20')).toBe(true);
    expect(isXPostUrl('https://mobile.twitter.com/a_b/status/1')).toBe(true);
  });
  it('rejects profiles, other sites, look-alikes, http and non-strings', () => {
    expect(isXPostUrl('https://x.com/coinncountry')).toBe(false);
    expect(isXPostUrl('https://x.com.evil.com/a/status/1')).toBe(false);
    expect(isXPostUrl('https://notx.com/a/status/1')).toBe(false);
    expect(isXPostUrl('http://x.com/a/status/1')).toBe(false);
    expect(isXPostUrl('x.com/a/status/1')).toBe(false);
    expect(isXPostUrl(' https://x.com/a/status/1')).toBe(false);
    expect(isXPostUrl('javascript:alert(1)')).toBe(false);
    expect(isXPostUrl('')).toBe(false);
    expect(isXPostUrl(undefined)).toBe(false);
    expect(isXPostUrl(42)).toBe(false);
  });
});

describe('isYoutubeVideoUrl', () => {
  it('accepts videos, Shorts, live and youtu.be links', () => {
    expect(isYoutubeVideoUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(true);
    expect(isYoutubeVideoUrl('https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=5')).toBe(true);
    expect(isYoutubeVideoUrl('https://youtube.com/shorts/abc123XYZ')).toBe(true);
    expect(isYoutubeVideoUrl('https://www.youtube.com/live/abc123XYZ/')).toBe(true);
    expect(isYoutubeVideoUrl('https://youtu.be/dQw4w9WgXcQ?si=x')).toBe(true);
  });
  it('rejects channels, other sites, look-alikes, http and non-strings', () => {
    expect(isYoutubeVideoUrl('https://www.youtube.com/@coinncountry')).toBe(false);
    expect(isYoutubeVideoUrl('https://www.youtube.com/watch')).toBe(false);
    expect(isYoutubeVideoUrl('https://www.youtube.com/watch?v=a')).toBe(false);
    expect(isYoutubeVideoUrl('https://youtu.be/')).toBe(false);
    expect(isYoutubeVideoUrl('https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ')).toBe(false);
    expect(isYoutubeVideoUrl('https://vimeo.com/123456')).toBe(false);
    expect(isYoutubeVideoUrl('http://youtu.be/dQw4w9WgXcQ')).toBe(false);
    expect(isYoutubeVideoUrl('not a link')).toBe(false);
    expect(isYoutubeVideoUrl(null)).toBe(false);
  });
});

describe('storyFollowLinks', () => {
  const yt = 'https://youtube.com/shorts/abc123XYZ';
  const x = 'https://x.com/coinncountry/status/1999';
  it('uses the story links when set', () => {
    expect(storyFollowLinks({ youtubeUrl: yt, xPostUrl: x })).toEqual({ youtubeUrl: yt, xUrl: x });
  });
  it('falls back to the header video, then to nothing (channel links)', () => {
    expect(storyFollowLinks({ youtubeUrl: '', youtubeVideoId: 'abc123', xPostUrl: '' })).toEqual({
      youtubeUrl: 'https://www.youtube.com/watch?v=abc123',
      xUrl: undefined,
    });
    expect(storyFollowLinks(undefined)).toEqual({ youtubeUrl: undefined, xUrl: undefined });
  });
  it('ignores links that are not proper YouTube or X links', () => {
    expect(storyFollowLinks({ youtubeUrl: 'https://evil.com', xPostUrl: 'javascript:1' })).toEqual({
      youtubeUrl: undefined,
      xUrl: undefined,
    });
  });
});
