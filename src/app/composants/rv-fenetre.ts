import { ChangeDetectionStrategy, Component } from '@angular/core';
import { SurcoucheBase } from './surcouche';

/** Fenêtre centrée, fond assombri. Réservée aux actions sans retour facile. */
@Component({
  selector: 'rv-fenetre',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  @if (ouvert()) {
    <div class="voile" (click)="fermer.emit()">
      <div class="fenetre" role="dialog" aria-modal="true" [attr.aria-labelledby]="idTitre" (click)="$event.stopPropagation()">
        <h2 class="t-fenetre" [id]="idTitre" data-titre tabindex="-1"><ng-content select="[titre]" /></h2>
        <div class="contenu"><ng-content /></div>
        <div class="actions"><ng-content select="[actions]" /></div>
      </div>
    </div>
  }`,
  styles: `
  .voile { position: absolute; inset: 0; z-index: 50; background: var(--r-voile); display: flex; align-items: center; justify-content: center; padding: 24px; animation: voile var(--r-duree-courte) ease-out; }
  .fenetre { width: 100%; max-height: 100%; overflow-y: auto; background: var(--r-surface); color: var(--r-texte); border-radius: var(--r-rayon-fenetre); padding: 28px 24px 24px; display: flex; flex-direction: column; gap: 16px; animation: monte var(--r-duree-courte) ease-out; }
  h2 { outline: none; }
  .contenu { display: flex; flex-direction: column; gap: 16px; color: var(--r-texte-doux); }
  .actions { display: flex; flex-direction: column; gap: var(--r-espace-boutons); margin-top: 8px; }
  @keyframes voile { from { opacity: 0; } }
  @keyframes monte { from { opacity: 0; transform: translateY(12px); } }
  `,
})
export class RvFenetre extends SurcoucheBase {}
