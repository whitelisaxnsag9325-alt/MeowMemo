import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'meowmemo-precache',
      apply: 'build',
      writeBundle({ dir }) {
        if (!dir) throw new Error('Missing build directory');
        const worker = join(dir, 'sw.js');
        const template = readFileSync(worker, 'utf8');
        const files = readdirSync(dir, { recursive: true, encoding: 'utf8' })
          .map((path) => path.replaceAll('\\', '/'))
          .filter((path) => path !== 'sw.js' && /\.(html|js|css|png|jpg|json)$/.test(path))
          .sort();
        const assets = files.map((path) => [
          path, createHash('sha256').update(readFileSync(join(dir, path))).digest('base64'),
        ]);
        if (!files.includes('index.html') || !template.includes('/* PRECACHE */ []')) {
          throw new Error('Incomplete MeowMemo precache');
        }
        const manifest = JSON.stringify(assets);
        const buildId = createHash('sha256').update(manifest).digest('hex').slice(0, 16);
        writeFileSync(worker, template.replace('/* PRECACHE */ []', manifest)
          .replace('__BUILD_ID__', buildId));
      },
    },
  ],
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          motion: ['framer-motion'],
          icons: ['lucide-react']
        }
      }
    }
  }
});
