import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { ROUTES } from '../config/routes';
import { NavService } from '../coeur/utilitaires/nav.service';
import { TextePipe } from '../coeur/utilitaires/textes';
import { RvIcone } from './rv-icone';

/** En-tête : retour, progression sur 5, action à droite (urgence, verrouiller ou rien). */
@Component({
  selector: 'rv-entete',
  imports: [RvIcone, TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <header class="entete">
    @if (retour()) {
      <button type="button" class="retour pressable" [attr.aria-label]="'commun.retour' | t" (click)="nav.retour()"><rv-icone nom="retour" /></button>
    } @else { <span class="retour"></span> }
    @if (progression() > 0) {
      <div class="progression" role="img" [attr.aria-label]="'commun.etape' | t: { n: progression() }">
        @for (i of segments; track i) { <span class="seg" [class.plein]="i <= progression()"></span> }
      </div>
    } @else { <span class="espace"></span> }
    @switch (action()) {
      @case ('urgence') { <button type="button" class="urgence pressable" (click)="nav.versCommun(routes.urgence)">{{ 'commun.urgence' | t }}</button> }
      @case ('verrouiller') { <button type="button" class="verrou pressable" (click)="verrouiller.emit()">{{ 'commun.verrouiller' | t }}</button> }
      @default { <span></span> }
    }
  </header>`,
  styles: `
  .entete { display: flex; align-items: center; gap: 12px; min-height: 48px; flex-shrink: 0; }
  .retour { width: 48px; height: 48px; margin-left: -12px; display: flex; align-items: center; justify-content: center; background: none; border: 0; color: var(--r-titre); border-radius: 24px; cursor: pointer; }
  .espace { flex: 1; }
  .progression { flex: 1; display: flex; gap: 8px; }
  .seg { flex: 1; height: 5px; border-radius: 3px; background: var(--r-progression-vide); }
  .seg.plein { background: var(--r-primaire); }
  .urgence { min-height: 44px; padding: 0 16px; border-radius: 22px; border: 0; background: var(--r-alerte-fond); color: var(--r-alerte-texte); font-weight: 700; font-size: 1rem; cursor: pointer; }
  .verrou { min-height: 44px; padding: 0 16px; border-radius: 22px; border: 0; background: var(--r-doux); color: var(--r-titre); font-weight: 700; font-size: 1rem; cursor: pointer; }
  `,
})
export class RvEntete {
  protected readonly nav = inject(NavService);
  protected readonly routes = ROUTES;
  readonly retour = input(true);
  /** Segments remplis sur 5 : 0 = pas de barre. */
  readonly progression = input(0);
  readonly action = input<'urgence' | 'verrouiller' | 'aucune'>('urgence');
  readonly verrouiller = output<void>();
  protected readonly segments = [1, 2, 3, 4, 5];
}
