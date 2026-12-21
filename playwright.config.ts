import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

/** Chromium déjà installé dans certains environnements (CI, conteneurs). Sinon, celui de Playwright. */
const chromiumLocal = '/opt/pw-browsers/chromium';

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4200',
    viewport: { width: 390, height: 844 },
    locale: 'fr-FR',
    trace: 'off',
    permissions: ['camera', 'microphone'],
    launchOptions: {
      ...(existsSync(chromiumLocal) ? { executablePath: chromiumLocal } : {}),
      args: ['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
    },
  },
  webServer: {
    command: 'npx ng build --configuration development && node scripts/serveur-statique.mjs dist/reveal/browser 4200',
    url: 'http://localhost:4200',
    reuseExistingServer: true,
    timeout: 240_000,
  },
});
