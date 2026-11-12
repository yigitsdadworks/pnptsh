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
      '@panoptes/ui': path.resolve(__dirname, '../../packages/ui/src/index.ts'),
      '@panoptes/edge-api-server': path.resolve(__dirname, '../../apps/edge-api-server/src/index.ts'),
      '@panoptes/edge-lan-hardware-service': path.resolve(__dirname, '../../apps/edge-lan-hardware-service/src/index.ts'),
      '@panoptes/station-usb-bridge': path.resolve(__dirname, '../../apps/station-usb-bridge/src/index.ts'),
      'zod': path.resolve(__dirname, '../../node_modules/.pnpm/node_modules/zod'),
      'decimal.js': path.resolve(__dirname, '../../node_modules/.pnpm/node_modules/decimal.js'),
    },
  },
});
