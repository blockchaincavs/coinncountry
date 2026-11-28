// Shapes of the site's data. A story is one JSON document (a Netlify Blob live, a local file on your computer).

export interface SiteSettings {
  name: string;
  tagline: string;
  description: string;
  logo: string;
  youtube: { url: string; handle: string };
  x: { url: string; handle: string };
  showAdPlaceholders: boolean;
  /** AdSense ad unit IDs per slot size, e.g. { "leaderboard": "1234567890" } (src/core/ads.ts). */
  adUnits?: Record<string, string>;
  /** Optional public contact email shown in the Contact section of the About page. */
  contactEmail?: string;
}

export interface Topic {
  name: string;
  slug: string;
}

export interface TopicWithCount extends Topic {
  count: number;
}

export interface Paragraph {
  type: 'p';
  text: string;
}
export interface PullQuote {
  type: 'quote';
  text: string;
}
export interface ThenNow {
  type: 'thenNow';
  then: { label: string; text: string };
  now: { label: string; text: string };
}
export type Block = Paragraph | PullQuote | ThenNow;

export interface Chapter {
  id: string;
  title: string;
  blocks: Block[];
}

export interface TimelineEntry {
  year: number;
  label: string;
  /** true puts this year on the homepage timeline. */
  home?: boolean;
  /** Optional picture for the homepage timeline (falls back to the story cover). */
  image?: string;
}

export interface ShortVideo {
  title: string;
  cover: string;
  youtubeId?: string;
}

export interface Source {
  title: string;
  publisher: string;
  url: string;
}

export interface Story {
  slug: string;
  status: 'published' | 'draft';
  featured?: boolean;
  title: string;
  seoTitle?: string;
  description: string;
  dek: string;
  summary: string;
  topic: Topic;
  /** Calendar dates as YYYY-MM-DD. */
  publishedAt: string;
  updatedAt?: string;
  factCheckedAt?: string;
  note?: string;
  cover: { src: string; alt: string; credit?: string };
  links?: {
    /** Plays in the page header (a long video). */
    youtubeVideoId?: string;
    videoMinutes?: number;
    /** Full link to this story's YouTube video or Short, for the "Watch the video" button. */
    youtubeUrl?: string;
    /** Full link to this story's post on X, for the "Discuss on X" button. */
    xPostUrl?: string;
  };
  shorts?: ShortVideo[];
  keyFacts?: string[];
  timeline?: TimelineEntry[];
  chapters: Chapter[];
  sources: Source[];
}
