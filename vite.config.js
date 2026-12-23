import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  // The same build runs at propcalc-dy7.pages.dev/ and in a folder, daike.eu/imushtestvo/.
  base: './',
  plugins: [react()],
  css: {
    postcss: './postcss.config.js',
  },
  build: {
    rollupOptions: {
      maxParallelFileOps: 5, // Limit the number of concurrent file operations
    },
  },
})
