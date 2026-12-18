import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // Forward /api calls to Express, so the browser sees one origin in dev
    // (this also keeps cookies simple for auth later).
    proxy: {
      '/api': 'http://localhost:5000',
    },
  },
});
