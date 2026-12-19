// Browser tests for the cart page. Bitbucket Pipelines runs them in the Playwright image and
// publishes test-results/e2e.xml, which the Spec2Test merge gate reads.
const { defineConfig } = require('@playwright/test');

const PORT = Number(process.env.PORT || 3100);

module.exports = defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['junit', { outputFile: 'test-results/e2e.xml' }]],
  use: { baseURL: `http://127.0.0.1:${PORT}` },
  webServer: {
    command: 'node src/server.js',
    url: `http://127.0.0.1:${PORT}/api/cart`,
    env: { PORT: String(PORT) },
    reuseExistingServer: !process.env.CI,
    timeout: 30000,
  },
});
