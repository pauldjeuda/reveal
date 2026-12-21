import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** Carte de choix du référent. Sélectionnée : contour canard et coin replié qui se lève en 200 ms. */
@Component({
  selector: 'rv-carte-referent',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <button type="button" class="carte pressable" role="radio" [attr.aria-checked]="selectionne()" [class.sel]="selectionne()" (click)="choisir.emit()">
    <span class="radio" aria-hidden="true"><span class="point"></span></span>
    <span class="texte">
      <span class="nom">{{ nom() }}</span>
      <span class="role">{{ role() }}</span>
      <span class="fonction">{{ fonction() }}</span>
    </span>
    @if (selectionne()) { <span class="coin" aria-hidden="true"></span> }
  </button>`,
  styles: `
  :host { display: block; }
  .carte { position: relative; overflow: hidden; width: 100%; display: flex; align-items: center; gap: 16px; text-align: left; padding: 26px 20px; border-radius: var(--r-rayon-carte); background: var(--r-surface); border: 2px solid var(--r-bord); color: var(--r-texte); cursor: pointer; }
  .carte.sel { border-color: var(--r-primaire); border-width: 3px; padding: 25px 19px; }
  .radio { width: 24px; height: 24px; flex-shrink: 0; border-radius: 50%; border: 2px solid var(--r-bord-champ); display: flex; align-items: center; justify-content: center; }
  .sel .radio { border-color: var(--r-primaire); border-width: 3px; }
  .point { width: 12px; height: 12px; border-radius: 50%; background: transparent; }
  .sel .point { background: var(--r-primaire); }
  .texte { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .nom { font-weight: 700; font-size: 1.1875rem; overflow-wrap: anywhere; }
  .role, .fonction { color: var(--r-texte-doux); font-size: 1rem; }
  .coin { position: absolute; top: 0; right: 0; width: 40px; height: 40px; background: linear-gradient(225deg, var(--r-abricot) 50%, var(--r-repli) 50%); border-bottom-left-radius: 14px; transform-origin: 100% 0; animation: coin var(--r-duree-courte) ease-out; }
  @keyframes coin { from { transform: scale(0); opacity: 0; } }
  `,
})
export class RvCarteReferent {
  readonly nom = input.required<string>();
  readonly role = input.required<string>();
  readonly fonction = input('');
  readonly selectionne = input(false);
  readonly choisir = output<void>();
}
