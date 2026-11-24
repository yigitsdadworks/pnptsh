import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  root: path.resolve(__dirname),
  test: {
    globals: true,
    environment: 'node',
    fileParallelism: false,
    include: ['src/**/*.test.ts'],
    passWithNoTests: true,
  },
  resolve: {
    alias: {
      '@panoptesh/kernel/testing': path.resolve(__dirname, '../../packages/kernel/src/testing/test-auth-helpers.ts'),
      '@panoptesh/kernel': path.resolve(__dirname, '../../packages/kernel/src/index.ts'),
      '@panoptesh/contracts': path.resolve(__dirname, '../../packages/contracts/src/index.ts'),
      '@panoptesh/db/testing': path.resolve(__dirname, '../../packages/db/src/testing/index.ts'),
      '@panoptesh/db': path.resolve(__dirname, '../../packages/db/src/index.ts'),
      '@panoptesh/domain': path.resolve(__dirname, '../../packages/domain/src/index.ts'),
      '@panoptesh/connector-logo-rest': path.resolve(__dirname, '../../packages/connector-logo-rest/src/index.ts'),
      '@panoptesh/connector-tr-statutory': path.resolve(__dirname, '../../packages/connector-tr-statutory/src/index.ts'),
      '@panoptesh/connector-ota-santsg': path.resolve(__dirname, '../../packages/connector-ota-santsg/src/index.ts'),
      '@panoptesh/edge-lan-hardware-service': path.resolve(__dirname, '../../apps/edge-lan-hardware-service/src/index.ts'),
      '@panoptesh/station-usb-bridge': path.resolve(__dirname, '../../apps/station-usb-bridge/src/index.ts'),
      '@panoptesh/pci-tokenization-vault': path.resolve(__dirname, '../../apps/pci-tokenization-vault/src/index.ts'),
      'zod': path.resolve(__dirname, '../../node_modules/.pnpm/node_modules/zod'),
      'decimal.js': path.resolve(__dirname, '../../node_modules/.pnpm/node_modules/decimal.js'),
    },
  },
});
