// Compila una prueba que importa módulos con JSON (tablas de ejemplo, cartografía) y la corre con node.
//   node tools/test-bundle.mjs tests/passage.test.mjs [-v]
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { basename } from 'node:path';
const [file, ...rest] = process.argv.slice(2);
const out = `tests/out/${basename(file)}`;
await build({ entryPoints: [file], bundle: true, platform: 'node', format: 'esm', outfile: out, loader: { '.json': 'json', '.csv': 'text' }, logLevel: 'warning' });
process.exit(spawnSync('node', [out, ...rest], { stdio: 'inherit' }).status);
