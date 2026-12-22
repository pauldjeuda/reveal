import { Component, input, model } from '@angular/core';
import { basculer } from '../coeur/textes';

/** Phrases préremplies : toucher ajoute au texte, toucher encore retire. */
@Component({
  selector: 'rv-phrases',
  template: `
    @for (p of phrases(); track p) {
      <button type="button" class="phrase" [attr.aria-pressed]="texte().includes(p)" (click)="texte.set(basculer(texte(), p))">{{ p }}</button>
    }
  `,
  host: { role: 'group', '[attr.aria-label]': 'nom()' },
  styles: `
    :host { display: flex; gap: 8px; overflow-x: auto; margin: 0 -24px; padding: 0 24px; scrollbar-width: none; flex-shrink: 0 }
  `,
})
export class Phrases {
  readonly nom = input.required<string>();
  readonly phrases = input.required<string[]>();
  readonly texte = model.required<string>();
  protected readonly basculer = basculer;
}
