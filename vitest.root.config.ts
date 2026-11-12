import { defineConfig, defaultExclude } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts', 'packages/**/*.test.ts', 'tools/**/*.test.ts'],
    exclude: [...defaultExclude, 'tests/e2e/**'],
    passWithNoTests: true,
    fileParallelism: false,
    testTimeout: 15000,
  },
  resolve: {
    alias: {
      '@panoptes/kernel': path.resolve(__dirname, './packages/kernel/src'),
      '@panoptes/contracts': path.resolve(__dirname, './packages/contracts/src'),
      '@panoptes/db': path.resolve(__dirname, './packages/db/src'),
      '@panoptes/domain': path.resolve(__dirname, './packages/domain/src'),
    },
  },
});
