import { DestroyRef, Directive, ElementRef, effect, inject, input, output } from '@angular/core';
import { NavService } from '../coeur/utilitaires/nav.service';

let compteur = 0;

/**
 * Socle des fenêtres et panneaux : retour système = réponse prudente, écran derrière inerte,
 * focus sur le titre à l'ouverture et retour au bouton d'origine à la fermeture.
 */
@Directive()
export abstract class SurcoucheBase {
  protected readonly hote = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly nav = inject(NavService);
  readonly ouvert = input(false);
  /** Émis pour toute fermeture « prudente » : retour système, appui à l'extérieur, geste vers le bas. */
  readonly fermer = output<void>();
  protected readonly idTitre = `rvt${++compteur}`;
  private retire: (() => void) | null = null;
  private origine: HTMLElement | null = null;

  constructor() {
    effect(() => {
      if (this.ouvert()) this.ouvrir();
      else this.fermerEffet();
    });
    inject(DestroyRef).onDestroy(() => this.fermerEffet());
  }

  private ecranDerriere(): Element | null | undefined {
    return this.hote.nativeElement.parentElement?.querySelector(':scope > .ecran');
  }

  private ouvrir(): void {
    if (this.retire) return;
    this.origine = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.retire = this.nav.empiler(() => this.fermer.emit());
    this.ecranDerriere()?.setAttribute('inert', '');
    queueMicrotask(() => setTimeout(() => this.hote.nativeElement.querySelector<HTMLElement>('[data-titre]')?.focus(), 30));
  }

  private fermerEffet(): void {
    if (!this.retire) return;
    this.retire();
    this.retire = null;
    this.ecranDerriere()?.removeAttribute('inert');
    this.origine?.focus?.();
    this.origine = null;
  }
}
