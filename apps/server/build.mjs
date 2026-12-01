import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const serverDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(serverDir, '../..');

await build({
  entryPoints: [path.join(serverDir, 'src/index.ts')],
  outfile: path.join(serverDir, 'dist/index.js'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node24',
  packages: 'external',
  alias: {
    '@nes/db': path.join(root, 'packages/db/src/index.ts'),
    '@nes/shared': path.join(root, 'packages/shared/src/index.ts'),
  },
});
