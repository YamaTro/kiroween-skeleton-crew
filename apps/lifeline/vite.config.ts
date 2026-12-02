import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/**
 * Static site build for Lifeline. No backend, no external APIs: the build
 * output is plain static files deployable to any static host (tech steering).
 */
export default defineConfig({
  plugins: [react()],
});
