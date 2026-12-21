import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Statut } from '../coeur/modeles/dossier';
import { TextePipe } from '../coeur/utilitaires/textes';

@Component({
  selector: 'rv-etiquette',
  imports: [TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="e" [class]="statut()">{{ cle() | t }}</span>`,
  styles: `
  :host { display: inline-block; flex-shrink: 0; }
  .e { display: inline-block; padding: 6px 14px; border-radius: var(--r-rayon-etiquette); font-weight: 700; font-size: 1rem; line-height: 1.3; }
  .nouveau { background: var(--r-conseil-fond); color: var(--r-conseil-texte); }
  .en_cours { background: var(--r-doux); color: var(--r-titre); }
  .clos { background: var(--r-clos-fond); color: var(--r-texte-doux); }
  `,
})
export class RvEtiquette {
  readonly statut = input.required<Statut>();
  protected readonly cle = computed(() => `etiquette.${this.statut()}`);
}
