# Source layout

Root HTML entry points, `assets/css/` stylesheets, `assets/js/` scripts, `assets/images/` deduplicated original image bytes within each page. Existing static architecture retained; no framework migration. Dashboard export fetches the original base stylesheet and inlines local images so downloaded HTML remains self-contained. Serve via HTTP (e.g. `python -m http.server 8000`); direct file:// export is unsupported.
