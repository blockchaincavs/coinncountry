# CoinNCountry website

The CoinNCountry story site: a newspaper-style homepage, one page per story, a timeline, YouTube and X links, and SEO built in.

Every story is one JSON file plus its images. The live site keeps them in Netlify Blobs (Netlify's file storage), not in this repository. Upload a story and the homepage card, timeline entry, topic page, sitemap and the story's own page appear on the next refresh. No code changes and no redeploy needed.

## Run it on your computer

You only do steps 1 and 2 once.

1. **Install Node.js.** Go to [nodejs.org](https://nodejs.org), download the version marked **LTS** (version 22 or newer), and install it like any app.
2. **Download the code and its tools.** Open the Terminal app (Mac) or PowerShell (Windows) and run these lines one at a time:

   ```
   git clone https://github.com/blockchaincavs/coinncountry.git
   cd coinncountry
   npm install
   ```

3. **Start the site:**

   ```
   npm run dev
   ```

   Open **http://localhost:4321** in your browser. A fresh copy has no stories yet; see "Add or edit a story" to download the live ones. Leave the Terminal window open while you use the site. To stop it, click the Terminal window and press `Ctrl + C`.

Next time, you only need to `cd coinncountry` and `npm run dev`.

## Add or edit a story

Stories are written on your computer (or in a Claude cloud session), checked, then uploaded to the live site. The local folders `content/stories/` and `public/media/` are a working copy that Git ignores, so story data never goes into GitHub.

**One-time setup: a Netlify token.** The upload script needs two settings:

- `NETLIFY_SITE_ID`: in Netlify, open your project, then **Project configuration > General > Project details** and copy **Project ID**.
- `NETLIFY_AUTH_TOKEN`: in Netlify, click your avatar, then **User settings > Applications > Personal access tokens > New access token**. Give it a name like "CoinNCountry stories", pick an expiry, and copy the token. Treat it like a password.

On your computer, put both in a file named `.env` in the project folder (Git ignores it):

```
NETLIFY_SITE_ID=your-project-id
NETLIFY_AUTH_TOKEN=your-token
```

In a Claude cloud session, the token goes in the cloud environment's settings instead (Claude tells you where), never in the chat.

**Steps:**

1. To edit an existing story, first download the live ones: `npm run -s stories:pull`. For a new story, copy `content/stories/_template.json` and rename the copy to your story's address, for example `panic-of-1907.json`. The file name must match the `"slug"` inside it.
2. Fill in the fields. Text goes between quotes. Set `"status"` to `"published"` when it's ready (`"draft"` uploads it but keeps it hidden).
3. Put the images in `public/media/<slug>/` (for example `public/media/panic-of-1907/cover.jpg`). A 1600×900 cover works best. JPG, PNG, WebP, AVIF and GIF work.
4. Preview it: `npm run dev`, then open http://localhost:4321.
5. Check your work: `npm run check-stories`. It points out a missing comma, a missing image, a title that's too long for Google, and similar problems.
6. Upload it: `npm run -s stories:upload -- panic-of-1907`. The script checks the story again, uploads it with any new or changed images, and updates the story list (if another upload is running, it waits for that one first). Refresh the live site and it's there.

Other commands:

| Command                                     | What it does                                                          |
| ------------------------------------------- | --------------------------------------------------------------------- |
| `npm run -s stories:upload -- --all`        | Uploads every story in `content/stories/`.                            |
| `npm run -s stories:verify`                 | Checks that every local story and image matches the live copy.        |
| `npm run -s stories:pull`                   | Downloads the live stories and images to your computer.               |
| `npm run -s stories:remove -- <slug> --yes` | Takes a story and its images off the live site. This can't be undone. |

What the main fields do:

| Field                     | What it's for                                                                                                   |
| ------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `slug`                    | The page address: `/stories/<slug>`. Lowercase letters, numbers and dashes.                                     |
| `featured`                | `true` puts the story in the big "Today's story" spot.                                                          |
| `title`, `dek`, `summary` | Headline, the italic line under it, and the homepage card text.                                                 |
| `seoTitle`, `description` | What Google and link previews show.                                                                             |
| `topic`                   | The section (for example Presidents). A new topic gets its own page and menu link automatically.                |
| `links.youtubeVideoId`    | The ID at the end of a YouTube link (`youtube.com/watch?v=`**`THIS_PART`**). Adds the play button on the story. |
| `links.youtubeUrl`        | Full link to the story's YouTube video or Short. The "Watch" button links there. Empty = the channel.           |
| `links.xPostUrl`          | Full link to the story's X post (`x.com/<name>/status/<number>`). Empty = the X profile.                        |
| `shorts`                  | Short covers for the "Seen it on Shorts?" row.                                                                  |
| `timeline`                | Dates in the story. `"home": true` puts that date on the homepage timeline.                                     |
| `chapters`                | The story text. Each block is a paragraph (`p`), a big pull quote (`quote`), or a Then vs now box (`thenNow`).  |
| `sources`                 | Every source used, shown at the bottom of the story.                                                            |

Brand settings (name, tagline, YouTube and X links, ad placeholders on/off) are in `content/site.json`. They are part of the code, so a change there goes live with the next merge into `main`.

## How the code is organized

| Folder                  | What's inside                                                                                  |
| ----------------------- | ---------------------------------------------------------------------------------------------- |
| `content/`              | Brand settings, the story template, and your local working copy of stories (not in Git).       |
| `public/media/`         | The logo, and your local working copy of story images (not in Git).                            |
| `src/core/`             | The rules: story order, topics, timeline, SEO data, sitemap, story checks. Fully tested.       |
| `src/adapters/`         | Where stories come from: Netlify Blobs on the live site, the local folders on your computer.   |
| `src/site-data.ts`      | The one place pages get their data from. Picks Netlify Blobs or the local folders.             |
| `scripts/`              | `check-stories` and the `stories:*` upload, verify, pull and remove commands.                  |
| `src/components/`       | Reusable pieces: story card, timeline, Then vs now box, follow buttons, ad slot, video player. |
| `src/pages/`            | Homepage, story page, all stories, topic pages, About, sitemap.xml and robots.txt.             |
| `src/styles/global.css` | Colors, fonts and layout.                                                                      |

The site is built with [Astro](https://astro.build) and renders each page on the server when it's requested (SSR). That means Google gets the full page, and new stories show up without rebuilding. Pages are never cached, so a reload always shows the latest stories. Images get a new web address whenever they change, so browsers can keep them, and Netlify's Image CDN sends phones a smaller copy.

## SEO built in

- Unique page titles, descriptions and share images (Open Graph and X cards) on every page.
- Structured data for Google: Article and BreadcrumbList on stories, Organization (with the YouTube and X links) and WebSite on the homepage.
- `/sitemap.xml` and `/robots.txt` are generated from the stories. robots.txt allows every crawler, including AI search and training bots.
- Key facts near the top of each story, dated fact checks and a numbered source list.

## Ads (Google AdSense)

`src/components/AdSlot.astro` is the one place ads live. Ads stay off until you add your AdSense publisher ID:

1. In Netlify: **Site configuration → Environment variables → Add a variable**. Key `ADSENSE_PUBLISHER_ID`, value your ID from AdSense (looks like `pub-1234567890123456`).
2. **Deploys → Trigger deploy → Deploy site**, so the new value is used.

Then the live site loads the AdSense code and serves `/ads.txt`. Ads only run on the live site, never on your computer or on previews. On your computer, each slot shows a dashed placeholder box (turn them off with `"showAdPlaceholders": false` in `content/site.json`). Once AdSense gives you ad units, their numbers go in `"adUnits"` in `content/site.json`, for example `{ "leaderboard": "1234567890" }` (sizes: `leaderboard`, `billboard`, `rectangle`, `skyscraper`, `in-article`).

## Run the finished version (like the real server will)

```
npm run build
npm start
```

Then open http://localhost:4321. Before going online, set your real address: create a file named `.env` in the project folder containing one line, `SITE_URL=https://your-domain.com` (used for the sitemap and SEO links).

## Put it online (Netlify)

Netlify builds the site from the `main` branch on GitHub. The settings live in `netlify.toml`, so in Netlify you only connect the repository. Optionally add the environment variable `SITE_URL` once you have your own domain (until then the site uses its Netlify address). Every merge into `main` publishes a new version of the code. Stories don't need a merge: `stories:upload` puts them live directly.

## For developers (you can skip this)

The project follows the [claude-scaffolding](https://github.com/blockchaincavs/claude-scaffolding) setup. None of it is needed to run the site.

```
npm run tests          # Jest tests with coverage (100% required for src/core/)
npm run typecheck      # TypeScript and Astro checks
npm run lint           # ESLint, including the "keep src/core pure" rules
npm run format         # Prettier
```

- Tests run the stories commands against a local Netlify Blobs server (`tests/blobs-server.ts`), never the live site.
- In a Claude Code cloud session, run the `stories:*` commands with `NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt` in front.

- `AGENTS.md` (loaded through `CLAUDE.md`) holds the standing rules for Claude Code. `ARCHITECTURE.md` explains where files go.
- `.claude/` has the shared Claude Code settings, a hook that runs the tests after every Claude turn, and the `draft-milestone` and `finish-milestone` skills.
- `plans/` holds the roadmap and milestone plans; `doc/` holds the requirements and the architecture diagram.
