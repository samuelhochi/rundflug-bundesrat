import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

// Baut nur die App-Hülle (React) als feste Dateien nach ../app/ (shell.js, shell.css).
// Das Spiel selbst (../js, ../css, ../assets) bleibt unverändertes klassisches JavaScript.
export default defineConfig({
  plugins: [react()],
  publicDir: false,
  build: {
    outDir: resolve(__dirname, '../app'),
    emptyOutDir: true,
    sourcemap: false,
    target: 'safari15',
    cssCodeSplit: false,
    modulePreload: false,
    rollupOptions: {
      input: resolve(__dirname, 'src/main.tsx'),
      output: {
        format: 'es',
        entryFileNames: 'shell.js',
        chunkFileNames: 'shell-[name].js',
        assetFileNames: 'shell[extname]',
        inlineDynamicImports: true,
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
  },
});
