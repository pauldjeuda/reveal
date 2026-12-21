import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { App } from '@capacitor/app';

type Gestionnaire = () => void;
export type Sens = 'avant' | 'arriere';

/**
 * Navigation et bouton retour. La flèche de l'en-tête, le bouton retour Android
 * et le bouton retour du navigateur font tous la même chose : `retour()`.
 * Le gestionnaire le plus récent (une fenêtre, sinon l'écran) répond en premier.
 */
@Injectable({ providedIn: 'root' })
export class NavService {
  private readonly routeur = inject(Router);
  private readonly pile: Gestionnaire[] = [];
  private sens: Sens = 'avant';
  private appelants: string[] = [];
  /** Appelé quand plus personne ne gère le retour : met l'app en arrière-plan. */
  private surRacine: Gestionnaire = () => {
    App.minimizeApp().catch(() => undefined);
  };

  readonly urlCourante = signal('/');

  constructor() {
    // Retour système : Android (Capacitor) et navigateur (popstate) passent par la même porte.
    App.addListener('backButton', () => this.retour()).catch(() => undefined);
    if (typeof history !== 'undefined') {
      history.pushState({ rv: 1 }, '');
      addEventListener('popstate', () => {
        history.pushState({ rv: 1 }, '');
        this.retour();
      });
    }
  }

  /** Classe d'animation d'entrée selon le sens du dernier déplacement. */
  classeEntree(): string {
    return this.sens === 'avant' ? 'entre-avant' : 'entre-arriere';
  }

  /** Déclare le gestionnaire de retour d'un écran ou d'une fenêtre ; il disparaît avec lui. */
  surRetour(gestionnaire: Gestionnaire, destroyRef: DestroyRef): void {
    destroyRef.onDestroy(this.empiler(gestionnaire));
  }

  /** Ajoute un gestionnaire de retour ; renvoie la fonction qui le retire. */
  empiler(gestionnaire: Gestionnaire): () => void {
    this.pile.push(gestionnaire);
    return () => {
      const i = this.pile.lastIndexOf(gestionnaire);
      if (i >= 0) this.pile.splice(i, 1);
    };
  }

  retour(): void {
    const g = this.pile[this.pile.length - 1];
    if (g) g();
    else this.surRacine();
  }

  async aller(url: string, sens: Sens = 'avant'): Promise<void> {
    this.sens = sens;
    await this.routeur.navigateByUrl(url, { replaceUrl: true });
    this.urlCourante.set(this.routeur.url);
  }

  /** Ouvre un écran commun (Urgence, Ce que Reveal protège) en gardant l'écran d'où l'on vient. */
  versCommun(url: string): Promise<void> {
    this.appelants.push(this.routeur.url);
    return this.aller(url, 'avant');
  }

  retourCommun(repli: string): Promise<void> {
    return this.aller(this.appelants.pop() ?? repli, 'arriere');
  }

  /** Oublie les écrans mémorisés (après un effacement). */
  oublier(): void {
    this.appelants = [];
  }
}
