import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Client-only SPA, no backend required — deployed as a static site (e.g. Vercel).
export default defineConfig({
  plugins: [react()],
  server: { port: 5173 },
});
