import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts'],
    passWithNoTests: true,
  },
  resolve: {
    alias: {
      '@panoptes/kernel': path.resolve(__dirname, '../kernel/src/index.ts'),
      '@panoptes/contracts': path.resolve(__dirname, '../contracts/src/index.ts'),
      '@panoptes/db': path.resolve(__dirname, '../db/src/index.ts'),
      '@panoptes/domain': path.resolve(__dirname, '../domain/src/index.ts'),
    },
  },
});
