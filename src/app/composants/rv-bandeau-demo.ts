import { ChangeDetectionStrategy, Component } from '@angular/core';
import { REGLAGES } from '../config/reglages';
import { TextePipe } from '../coeur/utilitaires/textes';

/** « Démonstration : données fictives, rien n'est chiffré ni envoyé » : visible tant que MODE_DEMO vaut true. */
@Component({
  selector: 'rv-bandeau-demo',
  imports: [TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (actif) { <p class="demo" role="note">{{ 'commun.demo' | t }}</p> }`,
  styles: `:host { display: block; } .demo { background: var(--r-conseil-fond); color: var(--r-conseil-texte); border-radius: 12px; padding: 8px 12px; font-size: .875rem; line-height: 1.3; text-align: center; }`,
})
export class RvBandeauDemo { protected readonly actif = REGLAGES.MODE_DEMO; }
