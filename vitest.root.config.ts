import { defineConfig, defaultExclude } from 'vitest/config';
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
    include: [
      'tests/**/*.test.{ts,tsx}',
      'packages/**/*.test.{ts,tsx}',
      'apps/**/*.test.{ts,tsx}',
      'tools/**/*.test.{ts,tsx}',
    ],
    exclude: [...defaultExclude, 'tests/e2e/**'],
    passWithNoTests: true,
    fileParallelism: false,
    testTimeout: 15000,
    env: {
      PANOPTES_PII_BLIND_INDEX_KEY: 'vitest-only-wave7-sprint07-pii-blind-index-key-32bytes',
    },
  },
  resolve: {
    alias: {
      '@panoptesh/kernel/testing': path.resolve(__dirname, './packages/kernel/src/testing/test-auth-helpers.ts'),
      '@panoptesh/kernel': path.resolve(__dirname, './packages/kernel/src'),
      '@panoptesh/contracts': path.resolve(__dirname, './packages/contracts/src'),
      '@panoptesh/db/testing': path.resolve(__dirname, './packages/db/src/testing/index.ts'),
      '@panoptesh/db': path.resolve(__dirname, './packages/db/src'),
      '@panoptesh/domain': path.resolve(__dirname, './packages/domain/src'),
      '@panoptesh/ui': path.resolve(__dirname, './packages/ui/src'),
      '@panoptesh/connector-logo-rest': path.resolve(__dirname, './packages/connector-logo-rest/src'),
      '@panoptesh/connector-tr-statutory': path.resolve(__dirname, './packages/connector-tr-statutory/src'),
      '@panoptesh/connector-ota-santsg': path.resolve(__dirname, './packages/connector-ota-santsg/src'),
      '@panoptesh/edge-api-server': path.resolve(__dirname, './apps/edge-api-server/src'),
      '@panoptesh/edge-lan-hardware-service': path.resolve(__dirname, './apps/edge-lan-hardware-service/src'),
      '@panoptesh/station-usb-bridge': path.resolve(__dirname, './apps/station-usb-bridge/src'),
      '@panoptesh/pci-tokenization-vault': path.resolve(__dirname, './apps/pci-tokenization-vault/src'),
      '@panoptesh/web-enterprise': path.resolve(__dirname, './apps/web-enterprise/src'),
      '@panoptesh/pos-kds-terminal': path.resolve(__dirname, './apps/pos-kds-terminal/src'),
      '@panoptesh/staff-mobile-pwa': path.resolve(__dirname, './apps/staff-mobile-pwa/src'),
      '@panoptesh/guest-owner-superapp': path.resolve(__dirname, './apps/guest-owner-superapp/src'),
      '@panoptesh/elektra-cutover-cli': path.resolve(__dirname, './tools/elektra-cutover-cli/src'),
      '@panoptesh/hil-hardware-simulators': path.resolve(__dirname, './tools/hil-hardware-simulators/src'),
    },
  },
});
