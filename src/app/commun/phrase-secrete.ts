import { Component, computed, model, signal } from '@angular/core';

/** Choix d'une phrase secrète d'au moins cinq mots, tapée deux fois. `phrase` reste vide tant qu'elle n'est pas valide. */
@Component({
  selector: 'rv-phrase-secrete',
  template: `
    <label>Phrase secrète, cinq mots au moins
      <input class="champ" [type]="visible() ? 'text' : 'password'" autocomplete="off" autocapitalize="none" [value]="a()" (input)="saisir(a, $event)">
    </label>
    @if (a() && !longue()) { <p class="doux" role="status">Encore trop courte : une phrase de cinq mots est facile à retenir et très difficile à deviner.</p> }
    <label>Confirmez la phrase
      <input class="champ" [type]="visible() ? 'text' : 'password'" autocomplete="off" autocapitalize="none" [value]="b()" (input)="saisir(b, $event)">
    </label>
    @if (longue() && b().length >= a().length && a() !== b()) { <p class="note alerte" role="alert">Les deux phrases sont différentes.</p> }
    <button type="button" class="lien" (click)="visible.set(!visible())">{{ visible() ? 'Masquer' : 'Afficher' }} la phrase</button>
    <p class="note">Cette phrase protège tous vos dossiers. Elle ne quitte jamais ce téléphone.</p>
  `,
  styles: ':host { display: flex; flex-direction: column; gap: 18px }',
})
export class PhraseSecrete {
  readonly phrase = model('');
  protected readonly a = signal('');
  protected readonly b = signal('');
  protected readonly visible = signal(false);
  protected readonly longue = computed(() => nettoyer(this.a()).split(' ').length >= 5);

  protected saisir(champ: typeof this.a, e: Event): void {
    champ.set((e.target as HTMLInputElement).value);
    this.phrase.set(this.longue() && this.a() === this.b() ? nettoyer(this.a()) : '');
  }
}

/** Un espace de trop ne doit pas empêcher d'ouvrir l'espace. */
export const nettoyer = (t: string): string => t.normalize('NFC').trim().replace(/\s+/g, ' ');
