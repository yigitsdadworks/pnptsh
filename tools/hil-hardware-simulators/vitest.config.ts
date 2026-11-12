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
      '@panoptes/kernel': path.resolve(__dirname, '../../packages/kernel/src/index.ts'),
      '@panoptes/contracts': path.resolve(__dirname, '../../packages/contracts/src/index.ts'),
      '@panoptes/db': path.resolve(__dirname, '../../packages/db/src/index.ts'),
      '@panoptes/domain': path.resolve(__dirname, '../../packages/domain/src/index.ts'),
    },
  },
});
