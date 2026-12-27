import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const cwd = new URL('../vendor/studio/',import.meta.url);
const npm = (...args) => execFileSync('npm',args,{cwd,stdio:'inherit'});
if (!existsSync(new URL('node_modules/.bin/vite',cwd))) npm('ci','--ignore-scripts','--no-fund','--no-audit');
npm('run','build');
