// A lock in Netlify Blobs so only one story upload rebuilds index.json at a time.
//
// Why: each upload saves its story, then lists every stored story and saves a new index. If two run
// at once, one can list before the other's story is saved, save last, and drop that story from the
// site. Holding this lock while listing and saving makes the last index saved always the complete one.
//
// The lock is a small blob (LOCK_KEY) created with onlyIfNew, so only one upload can create it.
// A lock older than staleMs (an upload that crashed or was stopped) is taken over with onlyIfMatch,
// so two waiting uploads can't both take it.
import type { Store } from '@netlify/blobs';

export const LOCK_KEY = 'upload.lock';

export interface LockOptions {
  /** Where messages go. */
  log: (line: string) => void;
  /** Milliseconds since 1970 (Date.now unless a test passes its own clock). */
  clock?: () => number;
  /** Waits this many milliseconds (setTimeout unless a test passes its own). */
  sleep?: (ms: number) => Promise<void>;
  /** A lock older than this was left behind by an upload that stopped. */
  staleMs?: number;
  /** Give up after waiting this long for another upload. */
  waitMs?: number;
  /** How often to check whether the other upload is done. */
  pollMs?: number;
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Runs `work` while holding the upload lock, waiting for any other upload to finish first. */
export async function withUploadLock<T>(
  store: Store,
  work: () => Promise<T>,
  {
    log,
    clock = Date.now,
    sleep = wait,
    staleMs = 60_000,
    waitMs = 90_000,
    pollMs = 1_000,
  }: LockOptions,
): Promise<T> {
  const deadline = clock() + waitMs;
  let told = false;
  for (;;) {
    const created = await store.setJSON(LOCK_KEY, { since: clock() }, { onlyIfNew: true });
    if (created.modified) break;
    const held = await store.getWithMetadata(LOCK_KEY, { type: 'json', consistency: 'strong' });
    if (!held) continue; // released just now: try again
    const since = Number((held.data as { since?: unknown } | null)?.since);
    if (held.etag && !(clock() - since <= staleMs)) {
      const taken = await store.setJSON(LOCK_KEY, { since: clock() }, { onlyIfMatch: held.etag });
      if (taken.modified) {
        log('  (an earlier upload stopped halfway; its lock was cleared)');
        break;
      }
      continue; // another upload took it first
    }
    if (clock() >= deadline) {
      throw new Error('Another upload is still running. Wait a minute, then try again.');
    }
    if (!told) log('  Another upload is running. Waiting for it to finish...');
    told = true;
    await sleep(pollMs);
  }
  try {
    return await work();
  } finally {
    await store.delete(LOCK_KEY);
  }
}
