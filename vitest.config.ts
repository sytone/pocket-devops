import { defineConfig } from 'vitest/config';

// Two projects: the Node packages, and the web app (jsdom + its own Vite config for aliases and CSS modules).
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'node',
          include: ['packages/{shared,server}/src/**/*.test.ts'],
          environment: 'node',
          restoreMocks: true,
        },
      },
      'packages/web/vite.config.ts',
    ],
  },
});
