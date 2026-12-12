import { execFileSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
execFileSync('npm', ['run', 'build:hosted'], {stdio:'inherit'});
// Keep explicit HTML routes, including the OAuth callback, unchanged.
await writeFile(new URL('../dist/_redirects', import.meta.url), '/ /index.html 302\n');
