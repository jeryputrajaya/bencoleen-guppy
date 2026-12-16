import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// base './' = aman untuk GitHub Pages (repo apa pun) dan Vercel
export default defineConfig({
  plugins: [react()],
  base: './',
  test: { environment: 'node', globalSetup: './vitest.global.js' },
});
