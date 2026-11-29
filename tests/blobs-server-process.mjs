// Starts a local Netlify Blobs server for tests and prints its port. Started by tests/blobs-server.ts
// in its own process, because the server package is ESM-only and Jest runs tests as CommonJS.
import { BlobsServer } from '@netlify/blobs/server';

const [directory, token] = process.argv.slice(2);
const server = new BlobsServer({ directory, token });

// The real Netlify Blobs handles each conditional write (onlyIfNew, onlyIfMatch) in one step. This
// local server checks, then writes, so two writes at once could both pass the check. Running writes
// and deletes one at a time makes it behave like the real thing for the upload lock tests.
let queue = Promise.resolve();
for (const method of ['put', 'delete']) {
  const original = server[method].bind(server);
  server[method] = (req) => {
    const done = queue.then(() => original(req));
    queue = done.catch(() => {});
    return done;
  };
}
const { port } = await server.start();
process.stdout.write(`${port}\n`);
process.on('SIGTERM', () => server.stop().then(() => process.exit(0)));
