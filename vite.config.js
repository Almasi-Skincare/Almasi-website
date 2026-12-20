import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const pages = ['index', 'digital-skin', 'products', 'about', 'contact'];

export default defineConfig({
  server: {
    host: '0.0.0.0',
    allowedHosts: true,
  },
  build: {
    rollupOptions: {
      input: pages.map((page) => fileURLToPath(new URL(`./${page}.html`, import.meta.url))),
    },
  },
});
