# M1: Production on Netlify, with stories in Netlify Blobs

Goal: the live site reads stories and images from Netlify Blobs, not the repo. Stories are added
with an upload script (no admin page). Production-ready, no corners cut.

## Decisions (made with the user)

- Hosting: Netlify for everything, deploying `main` (PR #5).
- Storage: Netlify Blobs only (no Netlify DB). One site-wide store `site-content`: `index.json`
  (every story plus image versions, one read per page), `stories/<slug>.json`, `media/<folder>/<file>`.
  The coordinator picked Blobs-only when the user said "let's go"; the user can still object.
- Adding stories: an upload script (`npm run -s stories:upload`), no admin page. Uses the
  `@netlify/blobs` API with a personal access token (`NETLIFY_AUTH_TOKEN`) and `NETLIFY_SITE_ID`.
- Caching (user, Nov 28): "We don't need the CDN if they can get the latest on reload." Pages are
  never cached, so there is nothing to purge after an upload. Images keep long caching only at
  versioned addresses (a new image gets a new address), and the Netlify Image CDN resizes them.
- Local development: `npm run dev` reads the gitignored local folders. `stories:pull` fills them
  from the live site; a fresh clone shows a hint on the homepage instead of stories.

## Edge cases (each has a test)

- Story with a problem (bad JSON, missing image, bad image path): nothing is uploaded.
- Unchanged image: skipped. Changed image: re-uploaded, new version, new address.
- Image path outside `/media/<slug>/`, with `..`, or of an unknown type: rejected by the checker,
  and the image route returns 404.
- Index would point at an image that was never uploaded: refused.
- No index yet on the live site: pages fail with a clear message (500, never cached), not an empty site.
- Damaged index: clear error.
- Image requested at an old version: newest copy sent with `no-store`.
- Removing a story whose images another story uses: refused. Unknown story: refused.
- Upload of one story keeps the others in the index. Drafts upload but stay hidden.
- Verify reports changed text, changed images, missing local images, invalid JSON, missing from index.
- Pull into an empty folder gives an identical copy (verify passes).
- Pages send `Cache-Control: no-cache` and `Netlify-CDN-Cache-Control: no-store`; responses that set
  their own caching keep it.

## Manual check

1. `NETLIFY=true npm run build`, then run the built Netlify function against a local Blobs server
   (done in the session: upload of all 9 stories, verify, re-upload skips 29 unchanged images,
   every page 200 with no-cache, images 200 immutable, unknown story 404, traversal 404).
2. After the token is set: `npm run -s stories:upload -- --all`, then `npm run -s stories:verify`,
   then open the Netlify site and a story page.

Results (Nov 28): uploaded 9 stories and 29 images to the live store; verify found no differences.
On the deploy preview, every page returned 200 with `Cache-Control: no-cache` (Netlify cache
bypassed), an unknown story 404, `/m/` images 200 `immutable`, and the Image CDN turned a 117 KB
cover into a 15 KB WebP at 800 px. The story files were then removed from Git (kept locally, ignored).

## Migration

1. User saves a Netlify token as a cloud Network secret for api.netlify.com (README, "Add or edit a story").
   Claude found the project ID through the API.
2. `stories:upload -- --all`, then `stories:verify` must report no differences.
3. Only then: `git rm --cached` the story JSON files and story images (kept locally, ignored by Git).
4. User merges `dev` into `main`. Before step 2, merging would show an error page on the live site.
