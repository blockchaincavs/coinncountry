import { LOCK_KEY, withUploadLock } from '../../src/adapters/upload-lock';
import { startTestBlobs, type TestBlobs } from '../blobs-server';

let blobs: TestBlobs;
const lines: string[] = [];
const log = (l: string) => lines.push(l);

beforeEach(async () => {
  blobs = await startTestBlobs();
  lines.length = 0;
});
afterEach(async () => {
  jest.restoreAllMocks();
  await blobs.stop();
});

/** A fake clock that moves forward only when the lock "sleeps". */
function fakeTime(start = 1_000_000) {
  let t = start;
  return { clock: () => t, sleep: async (ms: number) => void (t += ms) };
}

describe('withUploadLock', () => {
  it('runs the work, returns its result and removes the lock', async () => {
    const result = await withUploadLock(
      blobs.store,
      async () => {
        expect(await blobs.store.get(LOCK_KEY, { type: 'json' })).toHaveProperty('since');
        return 42;
      },
      { log },
    );
    expect(result).toBe(42);
    expect(await blobs.store.get(LOCK_KEY)).toBeNull();
    expect(lines).toEqual([]);
  });

  it('removes the lock even when the work fails', async () => {
    await expect(
      withUploadLock(blobs.store, () => Promise.reject(new Error('boom')), { log }),
    ).rejects.toThrow('boom');
    expect(await blobs.store.get(LOCK_KEY)).toBeNull();
  });

  it('runs two uploads one after the other, never at the same time', async () => {
    const events: string[] = [];
    const job = (name: string) => async () => {
      events.push(`${name} start`);
      await new Promise((r) => setTimeout(r, 30));
      events.push(`${name} end`);
    };
    await Promise.all([
      withUploadLock(blobs.store, job('A'), { log, pollMs: 5 }),
      withUploadLock(blobs.store, job('B'), { log, pollMs: 5 }),
    ]);
    expect([
      ['A start', 'A end', 'B start', 'B end'],
      ['B start', 'B end', 'A start', 'A end'],
    ]).toContainEqual(events);
    expect(lines).toEqual(['  Another upload is running. Waiting for it to finish...']);
  });

  it('gives up with a clear message when another upload holds the lock too long', async () => {
    const time = fakeTime();
    await blobs.store.setJSON(LOCK_KEY, { since: time.clock() });
    const work = jest.fn();
    await expect(
      withUploadLock(blobs.store, work, { log, ...time, staleMs: 60_000, waitMs: 5_000 }),
    ).rejects.toThrow('Another upload is still running. Wait a minute, then try again.');
    expect(work).not.toHaveBeenCalled();
    expect(lines).toHaveLength(1); // the waiting message is shown once
    expect(await blobs.store.get(LOCK_KEY)).not.toBeNull(); // the other upload's lock is kept
  });

  it('takes over a lock left behind by an upload that stopped', async () => {
    const time = fakeTime();
    await blobs.store.setJSON(LOCK_KEY, { since: time.clock() - 120_000 });
    expect(await withUploadLock(blobs.store, async () => 'ok', { log, ...time })).toBe('ok');
    expect(lines).toEqual(['  (an earlier upload stopped halfway; its lock was cleared)']);
    expect(await blobs.store.get(LOCK_KEY)).toBeNull();
  });

  it('treats an unreadable lock as left behind', async () => {
    await blobs.store.set(LOCK_KEY, 'not json');
    jest.spyOn(blobs.store, 'getWithMetadata').mockResolvedValueOnce({
      data: null,
      etag: (await blobs.store.getMetadata(LOCK_KEY))?.etag,
      metadata: {},
    } as never);
    expect(await withUploadLock(blobs.store, async () => 'ok', { log })).toBe('ok');
  });

  it('tries again when the lock is released or taken while it looks', async () => {
    const time = fakeTime();
    await blobs.store.setJSON(LOCK_KEY, { since: time.clock() - 120_000 });
    const realSet = blobs.store.setJSON.bind(blobs.store);
    const set = jest.spyOn(blobs.store, 'setJSON');
    // 1st look: the lock is gone. 2nd: another upload takes the stale lock first.
    jest.spyOn(blobs.store, 'getWithMetadata').mockResolvedValueOnce(null as never);
    set.mockImplementation((key, data, o) =>
      o && 'onlyIfMatch' in o && set.mock.calls.length < 5
        ? Promise.resolve({ modified: false })
        : realSet(key, data, o),
    );
    expect(await withUploadLock(blobs.store, async () => 'ok', { log, ...time })).toBe('ok');
    expect(set.mock.calls.length).toBeGreaterThanOrEqual(5);
  });
});
