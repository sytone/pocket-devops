import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { loadSettings } from '../../scripts/settings.mjs';

/** Dev server proxies the API to the local Fastify gateway so cookies stay same-origin. */
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // The API's port is resolved exactly as the server resolves it (environment, .env, shared defaults).
  const apiTarget = env.POCKET_API ?? `http://127.0.0.1:${loadSettings().port}`;

  return {
    plugins: [react()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: {
      host: true,
      port: 5173,
      proxy: {
        '/api': { target: apiTarget, changeOrigin: false },
        '/login': { target: apiTarget },
      },
    },
    build: {
      outDir: 'dist',
      sourcemap: false,
      chunkSizeWarningLimit: 700,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('highlight.js')) return 'highlight';
            if (
              /node_modules[\\/](react-markdown|remark|rehype|micromark|mdast|hast|unified|unist|vfile|dompurify)/.test(
                id,
              )
            ) {
              return 'markdown';
            }
            if (/node_modules[\\/](react|react-dom|react-router|scheduler|@tanstack)/.test(id))
              return 'vendor';
            return undefined;
          },
        },
      },
    },
    test: {
      name: 'web',
      include: ['src/**/*.test.{ts,tsx}'],
      environment: 'jsdom',
      globals: false,
      setupFiles: ['./src/test/setup.ts'],
      css: false,
      restoreMocks: true,
    },
  };
});
