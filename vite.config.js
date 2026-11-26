import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development the API is reached through this proxy, so the browser sees a
// single origin and the httpOnly refresh cookie (SameSite=Strict) just works.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: process.env.VITE_PROXY_TARGET || 'http://localhost:5000',
        changeOrigin: false,
      },
      // Socket.IO (real-time orders), including the WebSocket upgrade.
      '/socket.io': {
        target: process.env.VITE_PROXY_TARGET || 'http://localhost:5000',
        ws: true,
        changeOrigin: false,
      },
    },
  },
});
