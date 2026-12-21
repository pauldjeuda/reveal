import { ChangeDetectionStrategy, Component, ElementRef, effect, input, model, output, viewChild } from '@angular/core';
import { TextePipe } from '../coeur/utilitaires/textes';
import { RvIcone } from './rv-icone';

/** Composeur : trombone, champ qui grandit jusqu'à 4 lignes, bouton d'envoi. */
@Component({
  selector: 'rv-composeur',
  imports: [RvIcone, TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <div class="compo">
    <button type="button" class="trombone pressable" [attr.aria-label]="'conversation.joindre' | t" [disabled]="joindreDesactive()" (click)="joindre.emit()">
      <rv-icone nom="trombone" />
    </button>
    <textarea #champ rows="1" class="champ" [attr.aria-label]="'conversation.libelleChamp' | t" [placeholder]="placeholder()" [value]="valeur()"
      autocomplete="off" autocorrect="off" autocapitalize="sentences" spellcheck="false" (input)="saisie($event)" (focus)="focus.emit()"></textarea>
    <button type="button" class="envoi pressable" [attr.aria-label]="'conversation.envoyer' | t" [disabled]="!peutEnvoyer()" (click)="envoyer.emit()">
      <rv-icone nom="envoyer" [taille]="28" />
    </button>
  </div>`,
  styles: `
  :host { display: block; }
  .compo { display: flex; align-items: flex-end; gap: 8px; }
  .trombone { width: 48px; height: 52px; flex-shrink: 0; background: none; border: 0; color: var(--r-titre); cursor: pointer; display: flex; align-items: center; justify-content: center; }
  .trombone:disabled { opacity: .4; }
  .champ { flex: 1; min-width: 0; resize: none; border: 2px solid var(--r-bord-champ); border-radius: 18px; background: var(--r-surface); color: var(--r-texte); font: inherit; font-size: 1.0625rem; line-height: 1.4; padding: 12px 16px; min-height: 52px; max-height: calc(4 * 1.4em + 24px + 4px); outline: none; }
  .champ:focus { border-color: var(--r-primaire); }
  .champ::placeholder { color: var(--r-texte-aide); opacity: 1; }
  .envoi { width: 52px; height: 52px; flex-shrink: 0; border-radius: 18px; border: 0; background: var(--r-primaire); color: var(--r-sur-primaire); display: flex; align-items: center; justify-content: center; cursor: pointer; }
  .envoi:disabled { background: var(--r-desactive-fond); color: var(--r-desactive-texte); cursor: default; }
  `,
})
export class RvComposeur {
  readonly valeur = model('');
  readonly placeholder = input('Votre message');
  readonly peutEnvoyer = input(false);
  readonly joindreDesactive = input(false);
  readonly joindre = output<void>();
  readonly envoyer = output<void>();
  readonly focus = output<void>();
  private readonly champ = viewChild<ElementRef<HTMLTextAreaElement>>('champ');

  constructor() {
    effect(() => {
      this.valeur();
      const c = this.champ()?.nativeElement;
      if (c) { c.style.height = 'auto'; c.style.height = `${Math.min(c.scrollHeight, 4 * 22.4 + 28)}px`; }
    });
  }
  protected saisie(e: Event): void { this.valeur.set((e.target as HTMLTextAreaElement).value); }
}
