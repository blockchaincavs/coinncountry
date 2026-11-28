// Puts stories on the live site (Netlify Blobs), or brings them back to your computer.
//
//   npm run -s stories:upload -- <slug> [<slug> ...]   upload one or more stories (checks them first)
//   npm run -s stories:upload -- --all                 upload every story in content/stories/
//   npm run -s stories:verify                          compare your local stories with the live ones
//   npm run -s stories:pull                            download the live stories to your computer
//   npm run -s stories:remove -- <slug> --yes          take a story off the live site
//
// Needs two settings (in .env on your computer, or the cloud environment's variables):
//   NETLIFY_AUTH_TOKEN   a Netlify personal access token
//   NETLIFY_SITE_ID      the Netlify project's ID (Project configuration > General > Project details)
import { getStore } from '@netlify/blobs';
import { STORE_NAME } from '../src/adapters/netlify-blobs';
import {
  pullStories,
  removeStory,
  uploadStories,
  verifyStories,
} from '../src/adapters/story-publisher';

try {
  process.loadEnvFile();
} catch {
  /* no .env file: use the environment's variables */
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  const token = process.env.NETLIFY_AUTH_TOKEN;
  const siteID = process.env.NETLIFY_SITE_ID;
  if (!token || !siteID) {
    fail(
      'Set NETLIFY_AUTH_TOKEN and NETLIFY_SITE_ID first (see the README, "Add or edit a story").',
    );
  }
  const store = getStore({ name: STORE_NAME, siteID, token, consistency: 'strong' });
  const root = process.cwd();
  const opts = { log: (line: string) => console.log(line), now: new Date().toISOString() };
  const slugs = rest.filter((a) => !a.startsWith('--'));

  switch (command) {
    case 'upload': {
      const all = rest.includes('--all');
      if (!all && !slugs.length) fail('Name the story to upload, or use --all.');
      const r = await uploadStories(store, root, all ? 'all' : slugs, opts);
      console.log(
        `Done: ${r.stories} stories, ${r.uploaded} images uploaded, ${r.unchanged} unchanged.`,
      );
      return;
    }
    case 'verify': {
      const problems = await verifyStories(store, root);
      for (const p of problems) console.log(`  ✗ ${p}`);
      if (problems.length)
        fail(`${problems.length} difference(s) between your computer and the live site.`);
      console.log('Every local story matches the live site.');
      return;
    }
    case 'pull':
      await pullStories(store, root, opts.log);
      return;
    case 'remove': {
      const [slug] = slugs;
      if (!slug || slugs.length > 1) fail('Name exactly one story to remove.');
      if (!rest.includes('--yes'))
        fail(`This takes "${slug}" off the live site. Add --yes to confirm.`);
      await removeStory(store, slug, opts);
      return;
    }
    default:
      fail('Use one of: upload, verify, pull, remove (see the top of scripts/stories.ts).');
  }
}

main().catch((err: Error) => fail(err.message));
