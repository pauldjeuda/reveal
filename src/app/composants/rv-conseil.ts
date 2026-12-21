import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Encart abricot : un conseil. */
@Component({
  selector: 'rv-conseil',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="conseil"><ng-content /></div>`,
  styles: `.conseil { background: var(--r-conseil-fond); color: var(--r-conseil-texte); border-radius: var(--r-rayon-champ); padding: 16px; font-size: 1.0625rem; line-height: 1.4; } :host { display: block; }`,
})
export class RvConseil {}
