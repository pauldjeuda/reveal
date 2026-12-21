import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { REGLAGES } from '../config/reglages';
import { FormatCode, groupes, normaliserCode } from '../coeur/utilitaires/code';
import { t } from '../coeur/utilitaires/textes';

/** Affiche un code, court (6 cases sur une ligne) ou long (7 groupes de 4 en 2 colonnes). Les caractères arrivent un par un. */
@Component({
  selector: 'rv-code-affiche',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <div class="code" [class.long]="format() === 'long'" role="group" [attr.aria-label]="'Votre code'">
    @if (format() === 'court') {
      @for (c of caracteres(); track $index) {
        <span class="case mono" [style.animation-delay.ms]="$index * 120" [attr.aria-label]="lib($index + 1, caracteres().length)">{{ c }}</span>
      }
    } @else {
      @for (g of lesGroupes(); track $index) {
        <span class="groupe mono" [class.dernier]="$last" [style.animation-delay.ms]="$index * 120">
          @for (c of g; track $index) { <span [attr.aria-label]="lib($index + 1, 4)">{{ c }}</span> }
        </span>
      }
    }
  </div>`,
  styles: `
  :host { display: block; }
  .code { display: flex; gap: 8px; justify-content: space-between; }
  .case { flex: 1; height: 73px; display: flex; align-items: center; justify-content: center; background: var(--r-doux); color: var(--r-titre); border-radius: 18px; font-size: 2rem; animation: arrive 300ms ease-out backwards; }
  .code.long { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .groupe { display: flex; justify-content: center; gap: .35em; padding: 14px 8px; background: var(--r-doux); color: var(--r-titre); border-radius: 16px; font-size: 1.5625rem; animation: arrive 300ms ease-out backwards; }
  .groupe.dernier { grid-column: 1 / -1; }
  @keyframes arrive { from { opacity: 0; transform: translateY(8px); } }
  `,
})
export class RvCodeAffiche {
  readonly code = input.required<string>();
  readonly format = input<FormatCode>(REGLAGES.FORMAT_CODE);
  protected readonly caracteres = computed(() => [...normaliserCode(this.code())]);
  protected readonly lesGroupes = computed(() => groupes(this.code(), 'long').map((g) => [...g]));
  protected lib(n: number, total: number): string { return t('code.caseN', { n, t: total }); }
}
