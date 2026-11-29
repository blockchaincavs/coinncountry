# Architecture

The CoinNCountry website: fact-checked American and economic history stories for readers who found
the channel on YouTube or X. Pages render on the server on every request (Astro SSR: Netlify adapter on Netlify, Node adapter on your computer),
so Google sees full pages and new stories appear without a rebuild. On Netlify, stories and images live in
Netlify Blobs; on your computer, in the local `content/stories/` and `public/media/` folders (not in Git).

Diagram: [`doc/diagrams/architecture.drawio`](doc/diagrams/architecture.drawio) (open in draw.io).

## Layout

| Path                | Purpose                                                                                                                                            |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/core/`         | Pure logic: story ordering, topics, timeline, SEO data, sitemap, story validation. 100% tested.                                                    |
| `src/adapters/`     | `ContentSource` interface; `netlify-blobs.ts` (live), `json-files.ts` (local), `story-publisher.ts` (upload/pull/verify/remove), `upload-lock.ts`. |
| `src/site-data.ts`  | Picks the content source (Blobs when built on Netlify) and applies the core rules. The only data entry point for pages.                            |
| `src/middleware.ts` | Adds the security headers and the "never cache pages" headers (`src/core/cache-headers.ts`).                                                       |
| `src/pages/m/`      | Serves story images from Blobs at versioned addresses `/m/<hash>/<folder>/<file>`.                                                                 |
| `src/pages/`        | Astro routes: home, story, all stories, topic, about (with contact), privacy, 404, sitemap.xml, robots.txt, ads.txt.                               |
| `src/components/`   | Reusable UI: story card, story list (9 at a time + "Show more"), timeline, follow, ads, video.                                                     |
| `src/layouts/`      | Page shell with SEO tags and header/footer.                                                                                                        |
| `content/`          | `site.json` (brand settings, bundled into the site) and `stories/_template.json`. Local story files are gitignored.                                |
| `public/media/`     | `logo.png`. Local story images are gitignored.                                                                                                     |
| `scripts/`          | `check-stories.ts` and `stories.ts` (`npm run -s stories:upload                                                                                    | verify | pull | remove`). |
| `tests/`            | Jest tests, mirroring `src/`.                                                                                                                      |
| `doc/`, `plans/`    | Requirements, diagram, roadmap and milestone plans.                                                                                                |
| `.claude/`          | Shared Claude Code settings, the Stop hook that runs tests, project skills.                                                                        |

## Key design rules

- **Ports and adapters.** Pages depend on `site-data.ts`, which depends on the `ContentSource`
  interface. Netlify Blobs and the local JSON folders are two implementations of it.
- **Netlify Blobs layout.** One site-wide store, `site-content`: `index.json` (every story plus each
  image's version, so a page does one strongly consistent read), `stories/<slug>.json` (each story as
  written) and `media/<folder>/<file>` (images, with `{ hash, contentType }` metadata). Only
  `scripts/stories.ts` writes; the index is rebuilt last, after the story and its images are stored.
  The rebuild (list every story, save the index) holds `upload.lock` (`upload-lock.ts`), so uploads
  running at the same time can't drop each other's story; then the saved index is checked.
- **Caching.** Pages are never cached (`Cache-Control: no-cache`, `Netlify-CDN-Cache-Control: no-store`),
  so a reload always shows the latest upload and there is nothing to purge. Images are cached for a
  year at addresses that include a hash of their bytes, and resized by the Netlify Image CDN
  (`/.netlify/images?url=...&w=...`, via `image()` in `site-data.ts`).
- **Deterministic core.** No clock reads in `src/core/`; the masthead date gets `new Date()` from the layout.
- **One ad component.** Every ad slot goes through `src/components/AdSlot.astro`.
- **Security headers** come from one list in `src/core/security-headers.ts`. HTML pages also get a
  nonce-based Content-Security-Policy (`src/core/csp.ts`, Google's supported AdSense policy): the
  middleware makes a fresh nonce per page and adds it to every `<script>`, so no script needs it by hand.
- **Ads** (`src/core/ads.ts`): on only when `ADSENSE_PUBLISHER_ID` is set at build time and Netlify's
  `CONTEXT` is `production`. Ad unit IDs live in `content/site.json` → `adUnits`; `/ads.txt` is served
  from the same ID. Placeholders show only off the live site.
- **Secrets** exist only in server environment variables and the local `.env`.
