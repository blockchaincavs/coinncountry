// Astro settings. The site renders on the server (SSR) on every page load,
// so a new story shows up on the next refresh without rebuilding.
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import netlify from '@astrojs/netlify';

// Reads SITE_URL from a .env file, if you made one (one line: SITE_URL=https://your-domain.com).
try {
  process.loadEnvFile();
} catch {
  /* no .env file: use the default below */
}

// Netlify sets NETLIFY=true while it builds. Then stories come from Netlify Blobs and images are
// resized by the Netlify Image CDN. On your computer, stories come from content/ and public/media/.
const onNetlify = process.env.NETLIFY === 'true';

export default defineConfig({
  // Your public web address. Set SITE_URL once you buy the domain.
  // Netlify sets URL to the site's main address while it builds.
  site: process.env.SITE_URL || process.env.URL || 'http://localhost:4321',
  output: 'server',
  // One address per page: /stories/ redirects to /stories, so Google doesn't see duplicates.
  trailingSlash: 'never',
  adapter: onNetlify ? netlify() : node({ mode: 'standalone' }),
  vite: {
    define: {
      __ON_NETLIFY__: JSON.stringify(onNetlify),
      // Netlify's deploy context ("production", "deploy-preview", ...). Ads only run in "production".
      __DEPLOY_CONTEXT__: JSON.stringify(process.env.CONTEXT || 'dev'),
      // Your AdSense publisher ID (pub-…), set in Netlify. Empty means ads are off. Redeploy after changing it.
      __ADSENSE_PUBLISHER_ID__: JSON.stringify(process.env.ADSENSE_PUBLISHER_ID || ''),
    },
  },
});
