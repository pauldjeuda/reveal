import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  testMatch: '*.e2e.ts',
  timeout: 90_000,
  fullyParallel: true,
  use: {
    baseURL: 'http://localhost:4300',
    viewport: { width: 390, height: 844 },
    locale: 'fr-FR',
    launchOptions: {
      executablePath: process.env['CHROME'],
      args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
    },
  },
  webServer: { command: 'python3 -m http.server 4300 -d www', port: 4300, reuseExistingServer: true, stderr: 'ignore' },
});
