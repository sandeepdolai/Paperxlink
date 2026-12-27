# Creator time and worldwide link schedules

Both editors detect the creator’s device time zone from the browser. The first schedule entry saves that IANA zone with the link as `psTimeZone`. Both dates use the same zone. The zone stays with the link when the creator changes devices or travels. Clear both dates to start a new schedule in the current device zone. A legacy draft with no zone uses the zone shown in the editor.

The editor resolves each date using the daylight-saving rules for that date. Skipped times are rejected. A repeated time uses the earlier occurrence. The private draft keeps the calendar values. Publishing embeds a single UTC interval in the profile snapshot. The public profile database function checks its clock on each request, including on custom domains. The start is inclusive and the end is exclusive. Visitors who have the page open across a boundary can refresh to see the change.

## Deployment and tests

Run `npm test`, then `python tests/links_browser.py` with Playwright Chromium. The browser tests use private fixtures and a simulated publication call. They save schedules in several creator zones and verify identical UTC release times when publishing the same draft from other zones.

Run `node scripts/package-subscriptions.mjs /tmp/packed` to package the current overlays. Deploy `links.js` for the advanced editor and media route. Deploy `service.js` together with `gateway.js` on the dashboard and domain service. The standalone custom-domain Pages project also serves `gateway.js` with DB_URL and PUBLIC_KEY from the public app configuration. The public profile RPC handles all scheduling. No visitor time zone or location header is required.
