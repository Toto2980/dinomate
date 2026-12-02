import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    target: ['chrome107', 'safari16'],
    assetsInlineLimit: 0,
  },
});
