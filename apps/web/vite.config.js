import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// PREVIEW=1 builds a server-less preview (dist-preview): relative paths, in-memory routing and an in-browser stand-in API.
const preview = process.env.PREVIEW === '1';

export default defineConfig({
  base: preview ? './' : '/',
  define: { __PREVIEW__: JSON.stringify(preview) },
  plugins: [react()],
  resolve: { dedupe: ['three'] },
  server: { proxy: { '/api': { target: 'http://localhost:4000', changeOrigin: false } } },
  build: {
    outDir: preview ? 'dist-preview' : 'dist',
    chunkSizeWarningLimit: 1600,
    rollupOptions: { output: { manualChunks: { three: ['three'], modelviewer: ['@google/model-viewer'], react: ['react', 'react-dom', 'react-router-dom'] } } },
  },
});
