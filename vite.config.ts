import { Agent } from 'node:http';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

const path = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const apiPort = process.env.API_PORT ?? loadEnv('', path('.'), 'API_PORT').API_PORT ?? '4310';
const alias = { '@shared': path('./shared'), '@': path('./src') };

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias },
  server: {
    port: Number(process.env.PORT ?? 5173),
    // Reusing connections is quicker, and opening many at once can crash Node 24.15 on Windows.
    proxy: { '/api': { target: `http://localhost:${apiPort}`, agent: new Agent({ keepAlive: true }) } },
  },
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 700,
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'server',
          environment: 'node',
          include: ['tests/server/**/*.test.ts'],
          env: { BCRYPT_COST: '4' },
          testTimeout: 30_000,
          hookTimeout: 60_000,
        },
      },
      {
        extends: true,
        test: {
          name: 'ui',
          environment: 'jsdom',
          include: ['tests/ui/**/*.test.{ts,tsx}'],
          setupFiles: ['tests/ui/setup.ts'],
        },
      },
    ],
  },
});
