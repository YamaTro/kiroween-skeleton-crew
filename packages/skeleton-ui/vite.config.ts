import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

/**
 * Library build (ESM) for @skeleton/ui plus the vitest configuration
 * (jsdom environment, since the package renders React components).
 */
export default defineConfig({
  plugins: [react()],
  build: {
    lib: {
      entry: 'src/index.ts',
      formats: ['es'],
    },
    rollupOptions: {
      external: ['react', 'react-dom', '@skeleton/core'],
    },
  },
  test: {
    environment: 'jsdom',
  },
});
