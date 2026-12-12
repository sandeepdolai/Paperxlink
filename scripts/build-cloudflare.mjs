import { execFileSync } from 'node:child_process';
execFileSync('npm', ['run', 'build:hosted'], {stdio:'inherit',env:{...process.env,PAPERSTISH_CLEAN_ROUTES:'1'}});
