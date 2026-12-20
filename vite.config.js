import { defineConfig } from 'vite';

export default defineConfig({
  // './' => itch.io / CrazyGames pe relative paths se chalega
  base: './',
  server: {
    host: true,
    port: 5173
  },
  build: {
    target: 'esnext',
    chunkSizeWarningLimit: 2000
  }
});
