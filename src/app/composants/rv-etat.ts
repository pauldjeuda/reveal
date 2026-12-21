import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RvIcone, NomIcone } from './rv-icone';

/** Grande icône, titre, texte, actions : erreurs et écrans vides. */
@Component({
  selector: 'rv-etat',
  imports: [RvIcone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <div class="etat" role="status">
    <span class="ico" [class.alerte]="ton() === 'alerte'"><rv-icone [nom]="icone()" [taille]="44" /></span>
    <h1 class="t-fenetre" tabindex="-1">{{ titre() }}</h1>
    @if (texte()) { <p class="texte-doux">{{ texte() }}</p> }
    <div class="actions"><ng-content /></div>
  </div>`,
  styles: `
  :host { display: block; flex: 1; }
  .etat { height: 100%; min-height: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 16px; padding: 12px 0; }
  .ico { width: 88px; height: 88px; border-radius: 44px; background: var(--r-doux); color: var(--r-titre); display: flex; align-items: center; justify-content: center; }
  .ico.alerte { background: var(--r-alerte-fond); color: var(--r-alerte-texte); }
  .actions { width: 100%; display: flex; flex-direction: column; gap: var(--r-espace-boutons); margin-top: 8px; }
  `,
})
export class RvEtat {
  readonly icone = input<NomIcone>('info');
  readonly titre = input.required<string>();
  readonly texte = input('');
  readonly ton = input<'neutre' | 'alerte'>('neutre');
}
