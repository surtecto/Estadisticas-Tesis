import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
await build({ entryPoints: ['tests/modes.test.mjs'], bundle: true, platform: 'node', format: 'esm', outfile: 'tests/out/modes.test.mjs', loader: { '.json': 'json', '.csv': 'text' }, logLevel: 'warning' });
const r = spawnSync('node', ['tests/out/modes.test.mjs', ...process.argv.slice(2)], { stdio: 'inherit' });
process.exit(r.status);
