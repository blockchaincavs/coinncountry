// /ads.txt: tells ad buyers which ad accounts may sell ads on this site (src/core/ads.ts).
// Answers 404 until the AdSense publisher ID (ADSENSE_PUBLISHER_ID) is set in Netlify.
import type { APIRoute } from 'astro';
import { ADS_TXT } from '../site-data';

export const GET: APIRoute = () =>
  ADS_TXT
    ? new Response(ADS_TXT, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
    : new Response('No ads.txt yet.\n', {
        status: 404,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
