import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'cm.reveal.app',
  appName: 'Reveal',
  webDir: 'dist/reveal/browser',
  android: {
    allowMixedContent: false,
    // Jamais de capture, jamais de sauvegarde automatique : voir AndroidManifest.xml.
    webContentsDebuggingEnabled: false,
  },
  server: { androidScheme: 'https', cleartext: false },
  plugins: {
    SplashScreen: { launchShowDuration: 0, backgroundColor: '#F6F8F8' },
    PrivacyScreen: { enable: true },
  },
};

export default config;
