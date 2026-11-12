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
      '@panoptesh/kernel': path.resolve(__dirname, '../kernel/src/index.ts'),
      '@panoptesh/contracts': path.resolve(__dirname, '../contracts/src/index.ts'),
      '@panoptesh/db': path.resolve(__dirname, '../db/src/index.ts'),
      '@panoptesh/domain': path.resolve(__dirname, '../domain/src/index.ts'),
    },
  },
});
