import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // The API only accepts requests from origins in its CORS_ORIGINS (default
    // http://localhost:5173), so fail loudly instead of silently moving to another port.
    port: 5173,
    strictPort: true,
  },
});
