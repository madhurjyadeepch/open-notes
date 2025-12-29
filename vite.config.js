import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/tg-api': {
        target: 'https://api.telegram.org',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/tg-api/, ''),
      },
      '/tg-file': {
        target: 'https://api.telegram.org/file',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/tg-file/, ''),
      }
    }
  }
});
