# PaperStish custom domains

Publish the selected profile first. In Settings → Custom Domain, enter a root name in the www tab or an exact hostname under Other subdomain. A profile has one connection. Cancel or disconnect it before changing addresses.

1. Add the unique TXT record provided by the dashboard and keep it in place. Select Verify ownership. Only the successful DNS challenge reserves the hostname and triggers Pages registration.
2. Add the displayed DNS-only CNAME to paperstish-domains.pages.dev. Use a relative name if your provider appends the zone. A CNAME replaces any site at the same host. Leave unrelated records intact.
3. Check the status and open the HTTPS address. When using www, optionally enable permanent HTTPS forwarding from the root at the domain provider. This replaces the root website. PaperStish cannot configure or verify that redirect on the customer's behalf.
4. Unpublishing removes public content immediately. Disconnect before removing the records at the provider.

## Deployment

The active paperxlink Worker serves the profile renderer and app. The separate paperstish-domain-service Worker uses domains/service.js with the ACCOUNT, DB_URL and PUBLIC_KEY variables, plus the secret bindings PAGES_TOKEN (Pages Write on this account only) and DOMAIN_KEY. Store only the SHA-256 digest of the latter in paperstish_private.domain_service_key. The public gateway never receives these secrets. Its Pages project is paperstish-domains, with domains/gateway.js as the advanced-mode _worker.js and DB_URL and PUBLIC_KEY from the public app config.

The management route is paperstish.online/api/domains*. The temporary paperstish.online/assets/js/dashboard.js* route applies only the domain panel to the current live asset. The next full build contains the panel directly in assets/js/dashboard.js. Verify the built asset and remove that temporary route after that release. When updating the panel during the transition, keep the service's panelText synchronized with the block from the Custom domain panel marker to the Profile settings marker.

Every five minutes the service processes up to six pending registrations, disconnects and renewals. Unverified entries expire in 48 hours. Connected domains are rechecked after six hours. Routing stops after 36 hours without a successful check. Monitor Pages capacity, cron runs and DNS errors before adding large numbers of users. The dashboard supports manual DNS and provider-managed redirects. No DNS provider credentials are collected.
