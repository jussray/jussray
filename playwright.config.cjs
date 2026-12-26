const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests',
  // These independent node:test suites run explicitly before browser proof.
  testIgnore: '**/*.test.mjs',
  timeout: 30_000,
  workers: 1,
  reporter: [
    ['line'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
  ],
  use: {
    trace: 'on',
    screenshot: 'on',
    video: 'off',
  },
});
