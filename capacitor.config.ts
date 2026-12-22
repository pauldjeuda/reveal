import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'cm.reveal.app',
  appName: 'Reveal',
  webDir: 'www',
  loggingBehavior: 'none',
  android: { webContentsDebuggingEnabled: false },
};
export default config;
