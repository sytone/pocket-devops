import { build } from 'esbuild';
import { readFileSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));

// Workspace packages are bundled in; every other dependency stays external and is loaded from
// node_modules at runtime.
const external = Object.keys(pkg.dependencies ?? {}).filter((name) => !name.startsWith('@pocket/'));

rmSync(resolve(root, 'dist'), { recursive: true, force: true });

await build({
  entryPoints: {
    index: resolve(root, 'src/index.ts'),
    connect: resolve(root, 'src/cli/connect.ts'),
    'traffic-report': resolve(root, 'src/cli/traffic-report.ts'),
  },
  outdir: resolve(root, 'dist'),
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  sourcemap: true,
  external,
  logLevel: 'info',
});
