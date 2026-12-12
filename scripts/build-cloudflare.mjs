import { execFileSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
execFileSync('npm', ['run', 'build:hosted'], {stdio:'inherit',env:{...process.env,PAPERSTISH_CLEAN_ROUTES:'1'}});
// Explicit rewrites preserve clean browser URLs; the existing OAuth callback stays intact.
await writeFile(new URL('../dist/_redirects', import.meta.url), [
  '/ /home 302',
  '/index.html/editor /home/editor 302',
  '/home /index.html 200',
  '/home/ /index.html 200',
  '/home/editor /profile-editor.html 200',
  '/home/editor/ /profile-editor.html 200',
  '/home/analytics /index.html 200',
  '/home/analytics/ /index.html 200',
  '/home/settings /index.html 200',
  '/home/settings/ /index.html 200',
  '/home/my-page /index.html 200',
  '/home/my-page/ /index.html 200',
  '/login /auth.html 200',
  '/login/ /auth.html 200',
  '/signup /auth.html 200',
  '/signup/ /auth.html 200',
  ''
].join('\n'));
