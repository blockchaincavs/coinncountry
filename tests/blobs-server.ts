// A local Netlify Blobs server for tests (from @netlify/blobs). Tests never touch the live site.
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { getStore, type Store } from '@netlify/blobs';

export interface TestBlobs {
  store: Store;
  stop(): Promise<void>;
}

export async function startTestBlobs(name = 'site-content'): Promise<TestBlobs> {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'cnc-blobs-'));
  const token = 'test-token';
  const child = spawn(
    process.execPath,
    [path.join(__dirname, 'blobs-server-process.mjs'), directory, token],
    {
      stdio: ['ignore', 'pipe', 'inherit'],
    },
  );
  const [chunk] = (await once(child.stdout, 'data')) as [Buffer];
  const port = Number(chunk.toString().trim());
  const store = getStore({
    name,
    siteID: 'test-site',
    token,
    edgeURL: `http://localhost:${port}`,
    uncachedEdgeURL: `http://localhost:${port}`,
  });
  return {
    store,
    async stop() {
      child.kill('SIGTERM');
      await once(child, 'exit');
      await rm(directory, { recursive: true, force: true });
    },
  };
}
