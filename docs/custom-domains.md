# PaperStish custom domains

Publish the selected profile first. Choose Root domain, www or Subdomain in Settings → Custom Domain. A profile has one connection. Cancel or disconnect it before changing addresses.

## Root domain with existing HTTPS hosting

1. Enter the full root name, such as example.com. Keep DNS and the HTTPS certificate with your current host. A DNS record alone cannot set up this option.
2. Add the generated TXT record at _paperstish.example.com and verify it. Keep it in place.
3. Use a dedicated public site. The rewrite replaces its homepage. Do not forward login cookies or Authorization headers. In Vercel open the project, then CDN → Routing Rules → Add Rule. Match the host exactly and the path / exactly. Choose Rewrite to the unique destination shown in PaperStish, keep query strings and response headers, disable caching, save and publish. Remove any conflicting redirect to www. Other hosts can use a matching external HTTPS rewrite.
4. Check rewrite and HTTPS in the dashboard. We request the homepage with a random query parameter and check the response header for this connection. Redirects do not qualify. The profile is only served after activation. Remove the corresponding rule when disconnecting. Reconnecting generates a new destination.
5. The domain service imports gateway.js as a second module. Deploy both files together after the root_domains migration. Existing Pages routes keep using the same DNS instructions.

## www and other subdomains

1. Add the unique TXT record provided by the dashboard and keep it in place. Select Verify ownership. Only the successful DNS challenge reserves the hostname and triggers Pages registration.
2. Add the displayed DNS-only CNAME to paperstish-domains.pages.dev. Use a relative name if your provider appends the zone. A CNAME replaces any site at the same host. Leave unrelated records intact.
3. Check the status and open the HTTPS address. When using www, optionally enable permanent HTTPS forwarding from the root at the domain provider. This replaces the root website. PaperStish cannot configure or verify that redirect on the customer's behalf.
4. Unpublishing removes public content immediately. Disconnect before removing the records at the provider.

## Deployment

The active paperxlink Worker serves the profile renderer and app. The separate paperstish-domain-service Worker uses domains/service.js with the ACCOUNT, DB_URL and PUBLIC_KEY variables, plus the secret bindings PAGES_TOKEN (Pages Write on this account only) and DOMAIN_KEY. Store only the SHA-256 digest of the latter in paperstish_private.domain_service_key. The public gateway never receives these secrets. Its Pages project is paperstish-domains, with domains/gateway.js as the advanced-mode _worker.js and DB_URL and PUBLIC_KEY from the public app config.

The management route is paperstish.online/api/domains*. The temporary paperstish.online/assets/js/dashboard.js* route applies only the domain panel to the current live asset. The next full build contains the panel directly in assets/js/dashboard.js. Verify the built asset and remove that temporary route after that release. When updating the panel during the transition, keep the service's panelText synchronized with the block from the Custom domain panel marker to the Profile settings marker.

Every five minutes the service processes up to six pending registrations, disconnects and renewals. Unverified entries expire in 48 hours. Connected domains are rechecked after six hours. Routing stops after 36 hours without a successful check. Monitor Pages capacity, cron runs and DNS errors before adding large numbers of users. The dashboard supports manual DNS and provider-managed redirects. No DNS provider credentials are collected.
