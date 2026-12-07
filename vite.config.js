import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages'da sayt /yolda/ ostida ochiladi — BASE_PATH build paytida beriladi.
export default defineConfig({
  base: process.env.BASE_PATH || '/',
  plugins: [react()],
  server: { port: 5175 },
});
