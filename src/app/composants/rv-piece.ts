import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { PieceJointe } from '../coeur/modeles/piece-jointe';
import { minutesSecondes, taille } from '../coeur/utilitaires/duree';
import { TextePipe, t } from '../coeur/utilitaires/textes';
import { RvIcone } from './rv-icone';

/** Fichier joint : icône, nom court, durée ou taille, « Retirer ». */
@Component({
  selector: 'rv-piece',
  imports: [RvIcone, TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <div class="piece" [class.replie]="replie()">
    <button type="button" class="contenu-piece pressable" (click)="ouvrir.emit()">
      <span class="ico"><rv-icone [nom]="icone()" [taille]="24" /></span>
      <span class="txt"><span class="nom">{{ nom() }}</span><span class="aide">{{ 'recit.metadonnees' | t }}</span></span>
    </button>
    @if (retirable()) { <button type="button" class="retirer pressable" (click)="retirerClic()">{{ 'commun.retirer' | t }}</button> }
  </div>`,
  styles: `
  :host { display: block; }
  .piece { display: flex; align-items: center; background: var(--r-surface); border: 2px solid var(--r-bord); border-radius: var(--r-rayon-champ); transform-origin: top; transition: transform 200ms ease-out, opacity 200ms ease-out; }
  .piece.replie { transform: scaleY(0); opacity: 0; }
  .contenu-piece { flex: 1; min-width: 0; display: flex; align-items: center; gap: 14px; background: none; border: 0; text-align: left; padding: 14px 16px; min-height: 64px; cursor: pointer; color: var(--r-texte); }
  .ico { color: var(--r-titre); }
  .txt { display: flex; flex-direction: column; min-width: 0; }
  .nom { font-size: 1.0625rem; } .aide { font-size: .9375rem; color: var(--r-texte-doux); }
  .retirer { background: none; border: 0; color: var(--r-alerte-texte); font-weight: 700; font-size: 1rem; padding: 0 18px; min-height: 48px; cursor: pointer; }
  `,
})
export class RvPiece {
  readonly piece = input.required<PieceJointe>();
  readonly retirable = input(true);
  readonly ouvrir = output<void>();
  readonly retirer = output<void>();
  protected readonly replie = signal(false);
  protected readonly icone = computed(() => ({ photo: 'image', son: 'micro', video: 'video' } as const)[this.piece().type]);
  protected readonly nom = computed(() => {
    const p = this.piece();
    if (p.type === 'son') return t('recit.son', { d: minutesSecondes(p.dureeS ?? 0) });
    if (p.type === 'video') return t('recit.video', { d: minutesSecondes(p.dureeS ?? 0) });
    return t('recit.photo', { t: taille(p.octets) });
  });
  protected retirerClic(): void {
    this.replie.set(true);
    setTimeout(() => this.retirer.emit(), 200);
  }
}
