import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  root: path.resolve(__dirname),
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts'],
    passWithNoTests: true,
  },
  resolve: {
    alias: {
      '@panoptesh/kernel': path.resolve(__dirname, '../../packages/kernel/src/index.ts'),
      '@panoptesh/contracts': path.resolve(__dirname, '../../packages/contracts/src/index.ts'),
      '@panoptesh/db': path.resolve(__dirname, '../../packages/db/src/index.ts'),
      '@panoptesh/domain': path.resolve(__dirname, '../../packages/domain/src/index.ts'),
      '@panoptesh/connector-logo-rest': path.resolve(__dirname, '../../packages/connector-logo-rest/src/index.ts'),
      '@panoptesh/connector-tr-statutory': path.resolve(__dirname, '../../packages/connector-tr-statutory/src/index.ts'),
      '@panoptesh/connector-ota-santsg': path.resolve(__dirname, '../../packages/connector-ota-santsg/src/index.ts'),
      'zod': path.resolve(__dirname, '../../node_modules/.pnpm/node_modules/zod'),
      'decimal.js': path.resolve(__dirname, '../../node_modules/.pnpm/node_modules/decimal.js'),
    },
  },
});
