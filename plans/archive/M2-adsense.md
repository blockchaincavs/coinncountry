# M2: Google AdSense

**Goal:** the site is ready to apply to Google AdSense. Ads stay off until the user puts their AdSense
publisher ID in a Netlify environment variable; then the AdSense code, `ads.txt` and real ad units
switch on by themselves, under a script-limiting Content-Security-Policy.

**Before starting:** checked Nov 28, 2026 against Google's AdSense help (eligibility 9724, required
content 1348695, consent 13554116, supported CSP 16283098, ads.txt 12171612). Plan: section 6 of the
project's `website/website-plan.md`.

## Decisions (already made with the user)

- Apply to AdSense (user said go, Nov 28, 2026). Domain: `coinncountry.com`, already the site's main
  Netlify domain (canonical links already use it).
- Ads stay off until `ADSENSE_PUBLISHER_ID` is set in Netlify. Read at build time, so a redeploy is needed.
- Ads run only on the production deploy (`CONTEXT=production`), never on previews or your computer.
- Manual ad units in the existing `AdSlot` slots, with reserved space. Unit IDs go in
  `content/site.json` → `adUnits` once AdSense approves the site. Auto ads can be switched on in the
  AdSense dashboard without code.
- Placeholder boxes are hidden on the live site (reviewers shouldn't see "Ad slot" text).
- Consent banner: AdSense's own free, Google-certified "Privacy & messaging" tool (no code).
- Recommended timing (not enforced): apply at 15 to 25 stories.

## Files / modules

| File                                       | Exports / purpose                                                                       |
| ------------------------------------------ | --------------------------------------------------------------------------------------- |
| `src/core/ads.ts`                          | Publisher ID parsing, `ads.txt` text, ad unit parsing, `adsConfig` (on/off rules)       |
| `src/core/csp.ts`                          | Page CSP with a nonce (Google's supported AdSense policy), `addNonce`, `nonceFromBytes` |
| `src/middleware.ts`                        | Fresh nonce per HTML page, adds it to every `<script>`, sends the CSP                   |
| `src/pages/ads.txt.ts`                     | `/ads.txt` (404 until the publisher ID is set)                                          |
| `src/pages/privacy.astro`, `about.astro`   | Privacy page and a Contact section on About (AdSense needs both)                        |
| `src/components/AdSlot.astro`              | Real ad unit, placeholder (off production) or nothing                                   |
| `src/layouts/BaseLayout.astro`             | AdSense script + account meta tag, fills visible ad units                               |

## Edge cases (each needs a test)

- No / malformed publisher ID → ads off, no `ads.txt` line, no Google script.
- ID typed as `ca-pub-…`, `pub-…` or with spaces → same normalized ID.
- ID set but not the production deploy → ads off.
- Ad unit IDs that aren't digits, or unknown slot sizes → ignored.
- Placeholders: shown on your computer and previews, never on production.
- Every `<script>` gets the nonce, including ones with other attributes; a script that already has a
  nonce is left alone; `<scripts>`-like text isn't touched.
- CSP with ads on matches Google's supported policy; with ads off it doesn't allow `unsafe-eval` or http.
- Non-HTML responses (images, sitemap, ads.txt) keep the basic CSP.

## Manual check

```bash
npm run build && npm start   # then open http://localhost:4321/privacy, /about#contact, /ads.txt
```

Expected: pages load, no CSP errors in the browser console, "Show more" still works, `/ads.txt` is 404
without an ID and one `google.com, pub-…, DIRECT, f08c47fec0942fa0` line with one.

## Out of scope

- Applying to AdSense, creating ad units, consent message setup (the user does these in AdSense).
- Analytics, newsletter, US-state privacy messages.
