// Pure rules for choosing and ordering stories. No file or network access here.
import type { ShortVideo, Story, TimelineEntry, TopicWithCount } from './types';

/** Published stories, newest first; a "featured" story goes first among same-day stories. */
export function publishedStories(all: Story[]): Story[] {
  return all
    .filter((s) => s.status !== 'draft')
    .sort(
      (a, b) =>
        b.publishedAt.localeCompare(a.publishedAt) ||
        Number(Boolean(b.featured)) - Number(Boolean(a.featured)) ||
        a.title.localeCompare(b.title),
    );
}

/**
 * Lead story for the homepage, from a newest-first list: a "featured" story from the newest day,
 * or else the first (newest). An older featured story never pins the lead, so it moves on each day.
 */
export function pickLead(stories: Story[]): Story | undefined {
  const newest = stories[0]?.publishedAt;
  return stories.find((s) => s.featured && s.publishedAt === newest) ?? stories[0];
}

/** Topics that have at least one story, in the order they first appear. */
export function topicsOf(stories: Story[]): TopicWithCount[] {
  const seen = new Map<string, TopicWithCount>();
  for (const s of stories) {
    const t = seen.get(s.topic.slug) ?? { ...s.topic, count: 0 };
    t.count++;
    seen.set(s.topic.slug, t);
  }
  return [...seen.values()];
}

export interface HomeTimelineItem extends TimelineEntry {
  story: Story;
}

/** Every year marked "home" in any story, oldest first. */
export function homeTimeline(stories: Story[]): HomeTimelineItem[] {
  return stories
    .flatMap((s) => (s.timeline ?? []).filter((t) => t.home).map((t) => ({ ...t, story: s })))
    .sort((a, b) => a.year - b.year);
}

/** How many timeline years the homepage shows: two rows of four on a wide screen. */
export const HOME_TIMELINE_SIZE = 8;

/**
 * A slice of the timeline for one page load: start at a random entry, take the next `size`
 * entries (looping back to the oldest after the newest, so every entry gets equal turns),
 * then put them back in year order. `rng` returns a number in [0, 1), like Math.random.
 */
export function timelineWindow<T extends { year: number }>(
  items: T[],
  size: number,
  rng: () => number,
): T[] {
  if (items.length <= size) return items;
  const start = Math.min(Math.floor(rng() * items.length), items.length - 1);
  return Array.from({ length: size }, (_, i) => items[(start + i) % items.length] as T).sort(
    (a, b) => a.year - b.year,
  );
}

/** Up to `max` Shorts for the homepage, taking one from each story in turn. */
export function shortsRow(stories: Story[], max = 4): { short: ShortVideo; story: Story }[] {
  const out: { short: ShortVideo; story: Story }[] = [];
  const rounds = Math.max(0, ...stories.map((s) => s.shorts?.length ?? 0));
  for (let round = 0; round < rounds && out.length < max; round++) {
    for (const story of stories) {
      const short = story.shorts?.[round];
      if (short && out.length < max) out.push({ short, story });
    }
  }
  return out;
}

/** Other stories to suggest at the end of a story. */
export function readNext(stories: Story[], current: Story, max = 2): Story[] {
  return stories.filter((s) => s.slug !== current.slug).slice(0, max);
}

/** Chapter indexes (0-based) that get an in-article ad after them: after chapter 1 and 3, never after the last. */
export function adBreaks(chapterCount: number): Set<number> {
  return new Set([0, 2].filter((i) => i < chapterCount - 1));
}

/** How many story cards sit between two ads in a story list. Change this one number to change every list. */
export const STORIES_PER_AD = 3;

export type ListItem<T> = { kind: 'item'; item: T } | { kind: 'ad'; n: number };

/**
 * A list with an ad after every `every` items, so ads keep their spacing as stories are added.
 * Never puts an ad after the last item (the page's own end-of-list ad sits there). `n` counts ads from 1.
 */
export function withAds<T>(items: T[], every: number = STORIES_PER_AD): ListItem<T>[] {
  const out: ListItem<T>[] = [];
  const step = Math.max(1, Math.floor(every));
  items.forEach((item, i) => {
    out.push({ kind: 'item', item });
    if ((i + 1) % step === 0 && i < items.length - 1) out.push({ kind: 'ad', n: (i + 1) / step });
  });
  return out;
}

/** How many stories a list shows at first, and how many more each "Show more" press adds. A multiple of STORIES_PER_AD keeps ads evenly spaced. */
export const STORIES_PER_PAGE = 9;

/**
 * How many stories to show, from the page's `?show=` value. Anything missing or invalid means one page.
 * Rounds up to a whole page and never goes past the list's length.
 */
export function shownCount(
  param: string | null | undefined,
  total: number,
  step: number = STORIES_PER_PAGE,
): number {
  const size = Math.max(1, Math.floor(step));
  const asked = Number(param);
  const pages = Number.isFinite(asked) && asked > size ? Math.ceil(asked / size) : 1;
  return Math.max(0, Math.min(pages * size, total));
}

export type PagedListItem<T> = ListItem<T> & { hidden: boolean };

/**
 * `withAds`, with every story after the first `shown` (and every ad below them) marked hidden.
 * The "Show more" button takes the place of the ad that would sit right after the last shown story.
 */
export function pagedList<T>(
  items: T[],
  shown: number,
  every: number = STORIES_PER_AD,
): PagedListItem<T>[] {
  const step = Math.max(1, Math.floor(every));
  let before = 0; // stories placed so far
  return withAds(items, step).map((x) => {
    if (x.kind === 'item') return { ...x, hidden: before++ >= shown };
    return { ...x, hidden: x.n * step >= shown };
  });
}
