import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  // box2d3-wasm resolves its .wasm via import.meta.url; pre-bundling would break that path.
  optimizeDeps: { exclude: ['box2d3-wasm'] },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      output: {
        manualChunks: (id) => (id.includes('node_modules/.pnpm/phaser@') ? 'phaser' : undefined),
      },
    },
  },
});
