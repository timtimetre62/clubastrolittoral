import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// base relative : l'appli fonctionne sur GitHub Pages (/clubastrolittoral/) comme en local.
export default defineConfig({
  base: './',
  // LibRaw (RAW des appareils photo) lance son propre fil : on le laisse tel quel
  optimizeDeps: { exclude: ['libraw-wasm'] },
  worker: { format: 'es' },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      input: Object.fromEntries(['index', 'carte', 'quiz', 'outils', 'cadrage', 'lumiere', 'chant', 'echelle', 'compte', 'meteores', 'aurores', 'formation', 'polaire', 'atelier', 'traitement', 'seance', 'planetarium', 'labo', 'membres'].map((n) => [n, resolve(import.meta.dirname, `${n}.html`)])),
    },
  },
});
