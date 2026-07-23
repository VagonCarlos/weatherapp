import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Vite config for the React web UI. The CLI build (tsc → `dist/`) is separate,
// so the web bundle is emitted to `dist-web/` to avoid any collision.
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist-web',
  },
});
