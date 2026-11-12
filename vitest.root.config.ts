import { defineConfig, defaultExclude } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts', 'packages/**/*.test.ts', 'apps/**/*.test.ts', 'tools/**/*.test.ts'],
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
      '@panoptes/ui': path.resolve(__dirname, './packages/ui/src'),
      '@panoptes/edge-api-server': path.resolve(__dirname, './apps/edge-api-server/src'),
      '@panoptes/edge-lan-hardware-service': path.resolve(__dirname, './apps/edge-lan-hardware-service/src'),
      '@panoptes/station-usb-bridge': path.resolve(__dirname, './apps/station-usb-bridge/src'),
      '@panoptes/pci-tokenization-vault': path.resolve(__dirname, './apps/pci-tokenization-vault/src'),
      '@panoptes/web-enterprise': path.resolve(__dirname, './apps/web-enterprise/src'),
      '@panoptes/pos-kds-terminal': path.resolve(__dirname, './apps/pos-kds-terminal/src'),
      '@panoptes/staff-mobile-pwa': path.resolve(__dirname, './apps/staff-mobile-pwa/src'),
      '@panoptes/elektra-cutover-cli': path.resolve(__dirname, './tools/elektra-cutover-cli/src'),
      '@panoptes/hil-hardware-simulators': path.resolve(__dirname, './tools/hil-hardware-simulators/src'),
    },
  },
});
