import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal } from '@angular/core';

export type VarianteBouton = 'principal' | 'doux' | 'danger' | 'lien' | 'contour';

/**
 * Bouton. Un appui déclenche l'action une seule fois. Si l'action (une promesse) dure plus de 300 ms,
 * le bouton passe « en cours » : libellé remplacé, petit indicateur, largeur inchangée.
 */
@Component({
  selector: 'rv-bouton',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <button type="button" class="b pressable" [class]="variante()" [disabled]="inactif()" [attr.aria-busy]="occupe() || enCours() ? 'true' : null"
          [attr.aria-disabled]="inactif() ? 'true' : null" (click)="clic()">
    <span class="vrai">@if (occupe() || enCours()) { <span class="rond" aria-hidden="true"></span> <span>{{ libelleEnCours() }}</span> } @else { <ng-content /> }</span>
  </button>`,
  styles: `
  :host { display: block; }
  :host(.auto) { display: inline-block; }
  .b { position: relative; width: 100%; min-height: var(--r-hauteur-bouton); padding: 0 16px; border-radius: var(--r-rayon-bouton); border: 2px solid transparent;
    font-weight: 700; font-size: 1.125rem; line-height: 1.2; text-align: center; cursor: pointer; display: flex; align-items: center; justify-content: center; }
  .principal { background: var(--r-primaire); color: var(--r-sur-primaire); }
  .doux { background: var(--r-doux); color: var(--r-titre); }
  .danger { background: var(--r-danger); color: #fff; }
  .contour { background: transparent; border-color: var(--r-primaire); color: var(--r-titre); min-height: 48px; font-size: 1rem; }
  .lien { background: none; color: var(--r-titre); text-decoration: underline; font-weight: 400; min-height: 48px; font-size: 1rem; }
  .b:disabled { background: var(--r-desactive-fond); color: var(--r-desactive-texte); cursor: default; border-color: transparent; }
  .vrai { display: inline-flex; align-items: center; gap: 10px; justify-content: center; }
  .rond { width: 18px; height: 18px; border-radius: 50%; border: 3px solid currentColor; border-right-color: transparent; animation: tourne 800ms linear infinite; }
  @keyframes tourne { to { transform: rotate(360deg); } }
  `,
})
export class RvBouton {
  readonly variante = input<VarianteBouton>('principal');
  readonly desactive = input(false);
  readonly libelleEnCours = input('Envoi…');
  /** Action appelée à l'appui. Si elle renvoie une promesse, le bouton se bloque jusqu'à sa fin. */
  readonly action = input<(() => unknown) | null>(null);
  /** Forcer l'état « en cours » depuis l'extérieur. */
  readonly enCours = input(false);

  private readonly lance = signal(false);
  protected readonly occupe = signal(false);
  protected readonly inactif = computed(() => this.desactive() || this.lance() || this.enCours());
  private readonly detruit = inject(DestroyRef);
  private minuteur: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    this.detruit.onDestroy(() => clearTimeout(this.minuteur));
  }

  protected async clic(): Promise<void> {
    if (this.inactif()) return;
    this.lance.set(true);
    this.minuteur = setTimeout(() => this.occupe.set(true), 300);
    try {
      await this.action()?.();
    } finally {
      clearTimeout(this.minuteur);
      this.lance.set(false);
      this.occupe.set(false);
    }
  }
}
