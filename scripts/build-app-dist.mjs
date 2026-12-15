#!/usr/bin/env node
/**
 * Compiles a Panoptesh workspace TypeScript/TSX entrypoint into `./dist/index.js`
 * for production & cluster Node ESM execution without Vite SSR runtime overhead.
 */

import { createRequire } from 'node:module';
import { chmodSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const entryRel = process.argv[2] ?? 'src/index.ts';
const outRel = process.argv[3] ?? 'dist/index.js';
const cwd = process.cwd();
const entryAbs = path.resolve(cwd, entryRel);
const outAbs = path.resolve(cwd, outRel);
const isExecutableBin = outRel.endsWith('daemon-main.js');

const rootRequire = createRequire(path.join(REPO_ROOT, 'package.json'));
const vitestRequire = createRequire(rootRequire.resolve('vitest/package.json'));
const esbuild = vitestRequire('esbuild');

const WORKSPACE_ALIASES = {
  '@panoptesh/ui': path.join(REPO_ROOT, 'packages/ui/src/index.ts'),
  '@panoptesh/connector-logo-rest': path.join(REPO_ROOT, 'packages/connector-logo-rest/src/index.ts'),
  '@panoptesh/connector-tr-statutory': path.join(REPO_ROOT, 'packages/connector-tr-statutory/src/index.ts'),
  '@panoptesh/connector-ota-santsg': path.join(REPO_ROOT, 'packages/connector-ota-santsg/src/index.ts'),
  '@panoptesh/edge-api-server': path.join(REPO_ROOT, 'apps/edge-api-server/src/index.ts'),
  '@panoptesh/edge-lan-hardware-service': path.join(REPO_ROOT, 'apps/edge-lan-hardware-service/src/index.ts'),
  '@panoptesh/station-usb-bridge': path.join(REPO_ROOT, 'apps/station-usb-bridge/src/index.ts'),
  '@panoptesh/elektra-cutover-cli': path.join(REPO_ROOT, 'tools/elektra-cutover-cli/src/index.ts'),
  '@panoptesh/pos-kds-terminal': path.join(REPO_ROOT, 'apps/pos-kds-terminal/src/index.ts'),
  '@panoptesh/staff-mobile-pwa': path.join(REPO_ROOT, 'apps/staff-mobile-pwa/src/index.ts'),
  '@panoptesh/guest-owner-superapp': path.join(REPO_ROOT, 'apps/guest-owner-superapp/src/index.ts'),
};

const workspaceResolvePlugin = {
  name: 'panoptesh-workspace-aliases',
  setup(build) {
    build.onResolve({ filter: /^@panoptesh\// }, (args) => {
      if (WORKSPACE_ALIASES[args.path]) {
        return { path: WORKSPACE_ALIASES[args.path] };
      }
      const subMatch = args.path.match(/^(@panoptesh\/[^/]+)\/(.+)$/);
      if (subMatch && WORKSPACE_ALIASES[subMatch[1]]) {
        const pkgSrcDir = path.dirname(WORKSPACE_ALIASES[subMatch[1]]);
        const rawSub = subMatch[2].replace(/\.js$/, '');
        for (const ext of ['.ts', '.tsx', '.js', '/index.ts']) {
          const candidate = path.join(pkgSrcDir, `${rawSub}${ext}`);
          if (existsSync(candidate)) {
            return { path: candidate };
          }
        }
      }
      return undefined;
    });
  },
};

await esbuild.build({
  entryPoints: [entryAbs],
  outfile: outAbs,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  sourcemap: true,
  jsx: 'transform',
  jsxFactory: 'h',
  jsxFragment: 'Fragment',
  banner: {
    js: `${isExecutableBin ? '#!/usr/bin/env node\n' : ''}import { createRequire as __panopteshCreateRequire } from 'node:module';\nconst require = __panopteshCreateRequire(import.meta.url);`,
  },
  external: [
    'node:*',
    '@panoptesh/kernel',
    '@panoptesh/kernel/*',
    '@panoptesh/contracts',
    '@panoptesh/db',
    '@panoptesh/domain',
    'pg',
    'pg-native',
    'pg-pool',
    'decimal.js',
    'zod',
    'playwright',
    '@playwright/test',
    'vite',
    'vitest',
    'tsx',
  ],
  plugins: [workspaceResolvePlugin],
});

if (isExecutableBin) {
  chmodSync(outAbs, 0o755);
}

console.log(`Built ${path.relative(REPO_ROOT, outAbs)}`);
