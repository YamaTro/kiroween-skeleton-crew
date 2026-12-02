import { defineConfig } from 'vitest/config';

/**
 * Root vitest/vite config.
 *
 * - esbuild jsx "automatic" so .tsx files (skeleton-ui and its tests) build
 *   under the root `npm test` run without the React plugin.
 * - Default test environment stays node (core tests use node:fs); the UI
 *   test files opt into jsdom via a `@vitest-environment jsdom` docblock.
 */
export default defineConfig({
  esbuild: { jsx: 'automatic' },
  test: {
    environment: 'node',
  },
});
