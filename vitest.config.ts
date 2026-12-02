import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: [
      'packages/*/src/**/*.test.ts',
      'apps/*/src/**/*.test.ts',
      // Component tests opt into jsdom with a `@vitest-environment jsdom` comment.
      'apps/client/src/**/*.test.tsx',
    ],
    environment: 'node',
  },
});
