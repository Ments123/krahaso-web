import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        index: fileURLToPath(new URL('./index.html', import.meta.url)),
        data: fileURLToPath(new URL('./en/data/index.html', import.meta.url)),
        reklamo: fileURLToPath(new URL('./reklamo/index.html', import.meta.url)),
        ads: fileURLToPath(new URL('./en/ads/index.html', import.meta.url)),
      },
    },
  },
});
