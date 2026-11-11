import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const r = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/**
 * Only the framework-agnostic packages are unit tested here. They are pure
 * TypeScript by design (no React Native imports) so the suite runs in plain
 * Node with no transform shims.
 */
export default defineConfig({
  resolve: {
    alias: {
      '@do/domain': r('./packages/domain/src/index.ts'),
      '@do/state': r('./packages/state/src/index.ts'),
      '@do/data': r('./packages/data/src/index.ts'),
    },
  },
  test: {
    environment: 'node',
    include: ['packages/**/*.test.ts'],
    reporters: ['default'],
  },
});
