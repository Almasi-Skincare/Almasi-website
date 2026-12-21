import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const pages = [
  'index', 'digital-skin', 'products', 'about', 'contact',
  'privacy-policy', 'terms-and-conditions', 'refund-policy', 'earn-and-refer-policy',
];

export default defineConfig({
  server: {
    host: '0.0.0.0',
    allowedHosts: true,
    fs: {
      deny: ['**/almasi-contact/**', '**/.env', '**/.env.*', '**/*.{crt,pem}', '**/.git/**'],
    },
    proxy: {
      '/api/': 'http://127.0.0.1:8787',
    },
  },
  build: {
    rollupOptions: {
      input: pages.map((page) => fileURLToPath(new URL(`./${page}.html`, import.meta.url))),
    },
  },
});
