# CoinNCountry Website Requirements

Source of truth for the plan: the project's `website/website-plan.md` (Nov 27, 2026). Summary:

## General

- Astro (chosen Nov 27, 2026), TypeScript, server-side rendering so Google sees full pages.
- Runs locally with simple steps: install Node once, `npm install`, `npm run dev`.
- Tests for all logic (Jest), with coverage thresholds.

## Front end

- Design "Mix A and C": Broadsheet newspaper homepage and reading style, plus the Ledger timeline and
  "Then vs now" boxes. Brand palette: paper #efe4cc, ink #1f1a14, green #2f6b4f, dark green #173a2a,
  red #b3322a, gold #c99a1e. Fonts: Playfair Display 900 + Oswald.
- YouTube and X link buttons on the homepage and every story page.
- Ad slot placeholders until AdSense is approved (apply at 15 to 25 stories).

## Backend / data

- GitHub holds code only. Stories and images are content.
- Each story is one JSON document plus its images. Locally they sit in `content/stories/` and `public/media/` (a working copy, not in Git).
- Netlify hosting with deploys from the GitHub `main` branch. Stories and images live in Netlify Blobs
  (not in the repo), read live on each page load; pages are never cached, so a reload shows the latest.
  Stories are added with an upload script (no admin page).

## SEO

- Unique titles and descriptions, Open Graph/X cards, Article/BreadcrumbList/Organization/WebSite
  structured data, sitemap.xml, robots.txt allowing all bots (including AI bots).

## Domain rules

- Every fact is fact-checked and cited, except clearly marked guesses ("maybe...").
- Brand name is always "CoinNCountry".
- Finance and crypto stories say they aren't investment advice.

## Out of scope (for now)

- Newsletter signup, animated scenes, custom domain, AdSense code.
