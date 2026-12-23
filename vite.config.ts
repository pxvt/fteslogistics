import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// base './' + HashRouter => deploys to any static host (Nginx, GitHub Pages, S3...)
export default defineConfig({
  base: './',
  plugins: [react()],
  test: { environment: 'node', testTimeout: 20000 },
});
