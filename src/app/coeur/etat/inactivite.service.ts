import { Injectable, inject } from '@angular/core';
import { App } from '@capacitor/app';
import { REGLAGES } from '../../config/reglages';
import { ROUTES } from '../../config/routes';
import { EspaceReferentService } from '../services/referent.service';
import { NavService } from '../utilitaires/nav.service';
import { SessionReferentStore } from './session-referent.store';

/**
 * Verrouillage de l'espace référent après 2 minutes d'inactivité, y compris en arrière-plan
 * (on contrôle l'heure au retour, car les minuteurs peuvent être suspendus).
 */
@Injectable({ providedIn: 'root' })
export class InactiviteService {
  private readonly store = inject(SessionReferentStore);
  private readonly espace = inject(EspaceReferentService);
  private readonly nav = inject(NavService);
  private dernierGeste = Date.now();

  demarrer(): void {
    const geste = () => { this.dernierGeste = Date.now(); };
    for (const e of ['pointerdown', 'keydown', 'touchstart', 'scroll', 'input']) addEventListener(e, geste, { capture: true, passive: true });
    setInterval(() => this.controler(), 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.controler(); });
    App.addListener('appStateChange', (s) => { if (s.isActive) this.controler(); }).catch(() => undefined);
  }

  /** Appelé quand l'espace vient d'être déverrouillé. */
  reinitialiser(): void { this.dernierGeste = Date.now(); }

  private controler(): void {
    if (this.store.deverrouille() && Date.now() - this.dernierGeste >= REGLAGES.VERROU_INACTIVITE_S * 1000) this.verrouiller();
  }

  /** Vide la mémoire et mène à l'écran de déverrouillage. */
  verrouiller(): void {
    this.espace.verrouiller();
    this.store.verrouiller();
    this.nav.aller(ROUTES.refDeverrouillage, 'arriere');
  }
}
