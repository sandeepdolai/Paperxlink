# PaperStish

PaperStish is a link-in-bio application with an existing static dashboard, authentication interface and visual profile editor. This branch includes a repeatable frontend build and private Supabase drafts and media.

## Local development

Requires Node.js 22 or newer. No npm dependencies are required for the current build.

```sh
npm run verify
npm start
```

Open http://127.0.0.1:8000/ for the dashboard, /auth.html for the welcome/authentication flow, and /profile-editor.html for the visual editor.

`npm run dev` builds and starts a local server (restart after source changes). `PORT` and `HOST` configure the development server. `npm run build` creates a clean `dist/` directory suitable for static hosting, including a GitHub Pages project subdirectory.

## Automated tests

Run `npm test` from a fresh checkout for build integrity and profile storage tests. It builds the site first. `npm run verify` is an alias.

For the browser suite, install Python 3.12 and run the following inside a Python virtual environment.

```sh
python3 -m pip install -r tests/requirements.txt
python3 -m playwright install chromium firefox webkit
npm run test:browser -- --browser chromium
```

Use `firefox` or `webkit` for the other engines. Linux CI installs browser system dependencies with Playwright’s `--with-deps` flag. Each run builds the site, serves it on a temporary loopback port under `/Paperxlink/`, and writes its JSON report, screenshots and offline exports to `audit-results/<browser>/`. The suite checks four viewport sizes and exercises the dashboard and editor, including concurrent edits in two tabs.

GitHub Actions runs these checks on pushes to `develop`, pull requests targeting `develop` or `main`, and manual runs. The frontend regression jobs check the current app, including its disconnected sign-in feedback. The **Google sign-in release readiness** job requires evidence of a real authenticated session across all engines and sizes. The preview run does not establish a hosted provider session. To collect real evidence, run the hosted sign-in check described below. Run `python3 tests/release_readiness.py` after all three browser runs to reproduce the release check locally.

## Local database tests

With Docker running and Supabase CLI 3.6.0 installed, run the following from the repository root:

```sh
supabase start
supabase test db
```

A fresh local database applies the migrations in `supabase/migrations/`. CI uses an ephemeral database and tests two account identities, access permissions, revision conflicts, retries and account cleanup. The draft read/write contract is in [shared profile state](docs/architecture/shared-profile-state.md#private-database-drafts).

## Structure

- Root HTML: application entry points.
- `assets/css/`, `assets/js/`, `assets/images/`: frontend resources.
- `scripts/`: build and local server.
- `tests/`: build, storage, browser and release checks.
- `.github/workflows/`: browser audit of the built output.
- `docs/`: architecture and audit evidence.

Work on `develop`; preserve `main` and `backup/pre-production`.

## Release blockers

Hosted sign-in, draft sync and private media storage require Supabase project configuration. Public publishing, visitor analytics and payments are still pending. The release readiness check records the authentication blocker. Do not treat a successful static build as full SaaS readiness.

No secrets belong in the browser bundle. See [signed-in frontend setup](docs/architecture/shared-profile-state.md#signed-in-frontend) for the build variables, email templates and callback settings.

## Verify hosted Google sign-in

Build the app for the PaperStish Supabase project with `npm run build:hosted`. The checked-in settings in `config/paperstish-public.env` contain the project URL and browser publishable key. The default `npm run build` still supports the local preview.

Use the PaperStish app directory URL from the configured deployment. The account operator completes Google consent in a fresh browser context for each engine. Run this on a machine with a graphical browser and the Playwright dependencies above.

```sh
python tests/hosted_google_session.py https://YOUR-APP-HOST/YOUR-APP-PATH/
```

The check observes the Google handoff, the return to PaperStish and the private dashboard. It verifies the account with Supabase after reloading at each tested viewport. It writes pass results to a fresh directory under `audit-results/`. Pass that directory to `python tests/release_readiness.py` to check the evidence. The preview CI report and the hosted result have separate scopes.
