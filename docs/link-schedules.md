# Links and visitor-local schedules

Build with `npm test`, then run `python tests/links_browser.py` with Playwright Chromium. Use `node scripts/package-subscriptions.mjs /tmp/packed` for the current Worker overlays. The dashboard bundle uses the icon definitions and aliases in the visual editor. The build tests check that both bundles are generated.

## Delivery

- The Cloudflare Worker for public usernames is `paperstish-visitor-clock`. Deploy the packed `visitor-clock.js` with `gateway.js`. Its route is `paperstish.online/*`. More specific scripts take priority. The routes for `assets/*`, `home/*`, `api/*` and `auth/*` bypass the catch-all. The clock filters only scriptless public profile HTML.
- Deploy the standalone `domains/gateway.js` on the custom domain Pages project, with DB_URL and PUBLIC_KEY from the public app configuration. Deploy packed `service.js` and `gateway.js` together on the domain service with its existing bindings. Preserve the clock rule when replacing the temporary dashboard overlay.
- The `paperstish-links` Worker serves media lookups and the temporary visual editor overlay. A full static build already contains the visual editor integration. Deploy the public clock and gateways before enabling the publication hook.

## What visitors see

An opening of 09:00 on a date means 09:00 on that date in each visitor's region. The end is exclusive. Each request uses Cloudflare's estimated IANA time zone or a forwarded zone from a domain proxy. An unknown zone falls back to UTC. The browser preview follows the device's clock. A VPN or proxy can change the region used for public visits. An open profile must be reloaded to see a transition.

Newly published scheduled rows carry a local calendar range. The existing snapshot RPC bounds delivery to the interval from the earliest opening (UTC+14) to the latest closing (UTC−12). Within that interval, a scriptless row starts hidden and the edge removes it completely outside the visitor's window. This is a visibility feature. Scheduled URLs are public across regions and should never hold secrets. Hidden and archived links are excluded at publication. Older snapshots retain their absolute windows until republished.
