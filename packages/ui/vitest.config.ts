import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  esbuild: {
    jsx: 'transform',
    jsxFactory: 'h',
    jsxFragment: 'Fragment',
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    passWithNoTests: true,
  },
  resolve: {
    alias: {
      '@panoptesh/ui': path.resolve(__dirname, './src/index.ts'),
      '@panoptesh/kernel': path.resolve(__dirname, '../kernel/src/index.ts'),
      '@panoptesh/contracts': path.resolve(__dirname, '../contracts/src/index.ts'),
      '@panoptesh/db': path.resolve(__dirname, '../db/src/index.ts'),
      '@panoptesh/domain': path.resolve(__dirname, '../domain/src/index.ts'),
      '@panoptesh/pos-kds-terminal': path.resolve(__dirname, '../../apps/pos-kds-terminal/src/index.ts'),
      '@panoptesh/staff-mobile-pwa': path.resolve(__dirname, '../../apps/staff-mobile-pwa/src/index.ts'),
      '@panoptesh/guest-owner-superapp': path.resolve(__dirname, '../../apps/guest-owner-superapp/src/index.ts'),
    },
  },
});
