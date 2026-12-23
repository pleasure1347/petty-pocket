import { defineConfig } from 'vitest/config';

/** npm run test:browser: the built app in the Chrome on this computer, for what a simulated page can't show. */
export default defineConfig({
  test: {
    include: ['e2e/**/*.test.ts'],
    globalSetup: ['e2e/server.ts'],
    testTimeout: 40_000,
    hookTimeout: 40_000,
    maxWorkers: 4,
    // Each test has its own phone, so tests in one file can run side by side too.
    sequence: { concurrent: true },
    maxConcurrency: 4,
  },
});
