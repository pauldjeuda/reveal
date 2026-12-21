import { Injectable, signal } from '@angular/core';
import { Network } from '@capacitor/network';

/** Réseau : bandeau « Hors connexion » dans la conversation, jamais de fenêtre bloquante. */
@Injectable({ providedIn: 'root' })
export class ReseauService {
  readonly enLigne = signal(typeof navigator === 'undefined' ? true : navigator.onLine);
  constructor() {
    Network.getStatus().then((s) => this.enLigne.set(s.connected)).catch(() => undefined);
    Network.addListener('networkStatusChange', (s) => this.enLigne.set(s.connected)).catch(() => undefined);
    addEventListener('online', () => this.enLigne.set(true));
    addEventListener('offline', () => this.enLigne.set(false));
  }
}
