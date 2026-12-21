import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RvIcone, NomIcone } from './rv-icone';

/** Encart d'erreur (rouge) ou d'information (abricot) dans une conversation. Jamais de couleur seule : une icône l'accompagne. */
@Component({
  selector: 'rv-alerte',
  imports: [RvIcone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="alerte" [class.info]="type() === 'info'" [attr.role]="type() === 'erreur' ? 'alert' : 'status'">
    <rv-icone [nom]="icone()" [taille]="22" /><div><ng-content /></div></div>`,
  styles: `
  :host { display: block; }
  .alerte { display: flex; gap: 12px; align-items: flex-start; border-radius: var(--r-rayon-champ); padding: 14px 16px; font-size: 1rem; line-height: 1.4;
    background: var(--r-alerte-fond); color: var(--r-alerte-texte); }
  .alerte.info { background: var(--r-conseil-fond); color: var(--r-conseil-texte); }
  rv-icone { margin-top: 1px; }
  `,
})
export class RvAlerte {
  readonly type = input<'erreur' | 'info'>('erreur');
  readonly icone = input<NomIcone>('alerte');
}
