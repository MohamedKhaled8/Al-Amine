import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { localAuthPlugin } from './server/vitePlugin.mjs';

const rootDir = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  plugins: [react(), localAuthPlugin({ root: rootDir })],
  resolve: {
    alias: {
      '@': path.resolve(rootDir, 'src'),
      '@domain': path.resolve(rootDir, 'src/domain'),
      '@application': path.resolve(rootDir, 'src/application'),
      '@infrastructure': path.resolve(rootDir, 'src/infrastructure'),
      '@presentation': path.resolve(rootDir, 'src/presentation'),
    },
  },
});
