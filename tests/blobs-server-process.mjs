// Starts a local Netlify Blobs server for tests and prints its port. Started by tests/blobs-server.ts
// in its own process, because the server package is ESM-only and Jest runs tests as CommonJS.
import { BlobsServer } from '@netlify/blobs/server';

const [directory, token] = process.argv.slice(2);
const server = new BlobsServer({ directory, token });
const { port } = await server.start();
process.stdout.write(`${port}\n`);
process.on('SIGTERM', () => server.stop().then(() => process.exit(0)));
