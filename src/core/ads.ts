// Google AdSense rules: when ads are on, which ad unit goes in which slot, and the ads.txt line.
// Ads stay off until the AdSense publisher ID is set (ADSENSE_PUBLISHER_ID in Netlify), and they only
// run on the live (production) site, never on previews or your computer.

export type AdSize = 'leaderboard' | 'billboard' | 'rectangle' | 'skyscraper' | 'in-article';
export const AD_SIZES: readonly AdSize[] = [
  'leaderboard',
  'billboard',
  'rectangle',
  'skyscraper',
  'in-article',
];

/** Ad unit ID (the number AdSense shows as data-ad-slot) for each slot size. */
export type AdUnits = Partial<Record<AdSize, string>>;

export interface AdsConfig {
  /** "ca-pub-…" when ads are on, otherwise null. */
  client: string | null;
  /** Ad unit IDs, only kept while ads are on. */
  units: AdUnits;
  /** Show the dashed "Ad slot" boxes (on your computer and previews only). */
  showPlaceholders: boolean;
}

/** Google's fixed ID for itself in ads.txt files (same for every AdSense site). */
export const GOOGLE_ADS_TXT_ID = 'f08c47fec0942fa0';

/** The AdSense script every page loads once ads are on. */
export function adScriptUrl(client: string): string {
  return `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
}

/**
 * Cleans up the publisher ID as pasted from AdSense: "pub-1234…" or "ca-pub-1234…", any case, spaces
 * around it. Returns "pub-<digits>", or null if it isn't a publisher ID.
 */
export function parsePublisherId(raw: string | undefined): string | null {
  const m = /^(?:ca-)?pub-(\d{10,20})$/i.exec((raw ?? '').trim());
  return m ? `pub-${m[1]}` : null;
}

/** Keeps known slot sizes whose unit ID is all digits; anything else is ignored. */
export function parseAdUnits(raw: unknown): AdUnits {
  if (!raw || typeof raw !== 'object') return {};
  const units: AdUnits = {};
  for (const size of AD_SIZES) {
    const id = (raw as Record<string, unknown>)[size];
    if (typeof id === 'string' && /^\d{5,20}$/.test(id.trim())) units[size] = id.trim();
  }
  return units;
}

/** The ads.txt file, or null when there's no publisher ID yet (the page then answers 404). */
export function adsTxt(publisherId: string | null): string | null {
  return publisherId ? `google.com, ${publisherId}, DIRECT, ${GOOGLE_ADS_TXT_ID}\n` : null;
}

export interface AdsInput {
  /** ADSENSE_PUBLISHER_ID as set in Netlify (or .env). */
  publisherId: string | undefined;
  /** adUnits from content/site.json. */
  units: unknown;
  /** showAdPlaceholders from content/site.json. */
  placeholders: boolean;
  /** Netlify's deploy context: "production", "deploy-preview", "branch-deploy", or "dev" on your computer. */
  context: string;
}

/** Decides whether ads run and what each slot shows. */
export function adsConfig({ publisherId, units, placeholders, context }: AdsInput): AdsConfig {
  const live = context === 'production';
  const id = parsePublisherId(publisherId);
  const on = live && id !== null;
  return {
    client: on ? `ca-${id}` : null,
    units: on ? parseAdUnits(units) : {},
    showPlaceholders: placeholders && !live,
  };
}

/** What an ad slot of this size shows: a real ad, a placeholder box, or nothing. */
export function slotContent(ads: AdsConfig, size: AdSize): 'ad' | 'placeholder' | 'none' {
  if (ads.client && ads.units[size]) return 'ad';
  return ads.showPlaceholders ? 'placeholder' : 'none';
}
