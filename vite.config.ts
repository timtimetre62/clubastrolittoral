import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// base relative : l'appli fonctionne sur GitHub Pages (/clubastrolittoral/) comme en local.
export default defineConfig({
  base: './',
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      input: { carte: resolve(import.meta.dirname, 'index.html'), quiz: resolve(import.meta.dirname, 'quiz.html') },
    },
  },
});
