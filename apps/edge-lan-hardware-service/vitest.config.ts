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
      '@panoptes/kernel': path.resolve(__dirname, '../../packages/kernel/src/index.ts'),
      '@panoptes/contracts': path.resolve(__dirname, '../../packages/contracts/src/index.ts'),
    },
  },
});
