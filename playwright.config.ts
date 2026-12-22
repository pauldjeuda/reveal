import { defineConfig } from '@playwright/test';

/** Vrai serveur, vraie base : les parcours se suivent, dans l'ordre, sur la même installation. */
export default defineConfig({
  testDir: 'tests',
  testMatch: '*.e2e.ts',
  globalSetup: './tests/preparer.ts',
  timeout: 150_000,
  workers: 1,
  use: {
    baseURL: 'http://localhost:4300',
    viewport: { width: 390, height: 844 },
    locale: 'fr-FR',
    actionTimeout: 15_000,
    launchOptions: {
      executablePath: process.env['CHROME'],
      args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
    },
  },
  webServer: { command: 'python3 -m http.server 4300 -d www', port: 4300, reuseExistingServer: true, stderr: 'ignore' },
});
