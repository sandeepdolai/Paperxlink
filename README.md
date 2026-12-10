# PaperStish

PaperStish is a link-in-bio application with an existing static dashboard, authentication interface and visual profile editor. This branch establishes a repeatable frontend build; it is not yet a production backend.

## Local development

Requires Node.js 22 or newer. No npm dependencies are required for the current build.

```sh
npm run verify
npm start
```

Open http://127.0.0.1:8000/ for the dashboard, /auth.html for the welcome/authentication flow, and /profile-editor.html for the visual editor.

`npm run dev` builds and starts a local server (restart after source changes). `PORT` and `HOST` configure the development server. `npm run build` creates a clean `dist/` directory suitable for static hosting, including a GitHub Pages project subdirectory.

## Structure

- Root HTML: application entry points.
- `assets/css/`, `assets/js/`, `assets/images/`: frontend resources.
- `scripts/`: build and local server.
- `tests/`: static build integrity checks.
- `.github/workflows/`: browser audit of the built output.
- `docs/`: architecture and audit evidence.

Work on `develop`; preserve `main` and `backup/pre-production`.

## Release blockers

Real authentication, synchronized account data, storage, public publishing, analytics, payment integration and server-side security are not implemented. The browser suite intentionally retains the failing authentication checks. Do not treat a successful static build as full SaaS readiness.

No secrets belong in the browser bundle. A backend and its environment configuration will be introduced as separately verified work.
