import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular';
import { Capacitor } from '@capacitor/core';
import { Keyboard } from '@capacitor/keyboard';
import { PrivacyScreen } from '@capacitor/privacy-screen';
import { StatusBar } from '@capacitor/status-bar';
import { GARDE_PRODUCTION } from './config/garde-production';
import { routes } from './app.routes';
import { ReglagesPersistants } from './coeur/etat/reglages-persistants';
import { InactiviteService } from './coeur/etat/inactivite.service';
import { fournisseursServices } from './coeur/fournisseurs';
import { NavService } from './coeur/utilitaires/nav.service';

/** Au démarrage : réglages gardés, verrouillage du référent, aperçu masqué dans les applications récentes. */
async function demarrer(): Promise<void> {
  void GARDE_PRODUCTION; // Référence nécessaire : en production, le build échoue tant que MODE_DEMO vaut true.
  inject(NavService);
  inject(InactiviteService).demarrer();
  await inject(ReglagesPersistants).charger();
  // Aperçu masqué dans les applications récentes et captures d'écran bloquées, sur tous les écrans.
  if (Capacitor.isNativePlatform()) PrivacyScreen.enable().catch(() => undefined);
  Keyboard.setAccessoryBarVisible({ isVisible: false }).catch(() => undefined);
  StatusBar.setOverlaysWebView({ overlay: false }).catch(() => undefined);
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideIonicAngular({ mode: 'md', animated: false, rippleEffect: false }),
    provideRouter(routes, withComponentInputBinding()),
    ...fournisseursServices(),
    provideAppInitializer(demarrer),
  ],
};
