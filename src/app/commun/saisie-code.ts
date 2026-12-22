import { Component, computed, input, model } from '@angular/core';
import { normaliser } from '../coeur/constantes';

/** Cases de code : un seul vrai champ, posé sur des cases dessinées. */
@Component({
  selector: 'rv-saisie-code',
  template: `
    <input type="text" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false"
      [attr.aria-label]="nom()" [value]="valeur()" (input)="saisir($event)">
    @for (i of cases(); track i) { <span [class.actif]="i === valeur().length" aria-hidden="true">{{ valeur()[i] }}</span> }
  `,
  styles: `
    :host { position: relative; display: flex; gap: 8px }
    input { position: absolute; inset: 0; width: 100%; opacity: 0; font-size: 16px }
    span { flex: 1; height: 60px; display: grid; place-items: center; border: 2px solid var(--bord); border-radius: 14px;
      background: var(--surface); color: var(--titre); font: 700 1.6rem var(--police-code) }
    input:focus ~ .actif { border-color: var(--titre) }
  `,
})
export class SaisieCode {
  readonly nom = input.required<string>();
  readonly taille = input(6);
  readonly valeur = model('');
  protected readonly cases = computed(() => Array.from({ length: this.taille() }, (_, i) => i));

  protected saisir(e: Event): void {
    const champ = e.target as HTMLInputElement;
    champ.value = normaliser(champ.value).slice(0, this.taille());
    this.valeur.set(champ.value);
  }
}
