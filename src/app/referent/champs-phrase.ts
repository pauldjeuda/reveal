import { Component, ChangeDetectionStrategy, computed, model, output, signal } from '@angular/core';
import { RvChamp } from '../composants/rv-champ';
import { TextePipe, t } from '../coeur/utilitaires/textes';
import { compterMots, messageMots, motsManquants } from './phrases';

/** Phrase secrète + confirmation, avec les règles de R1 et R4a. `ok` se lit par la page. */
@Component({
  selector: 'rv-champs-phrase',
  imports: [RvChamp, TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <rv-champ [libelle]="'ref.phrase' | t" type="password" [(valeur)]="phrase" [aide]="'ref.phraseAide' | t" [erreur]="phrase() ? aideMots() : ''" [dernier]="false" />
  <rv-champ [libelle]="'ref.phraseConfirmer' | t" type="password" [(valeur)]="confirmation" [erreur]="differentes()" (sortieChamp)="quitte.set(true)" (valider)="valider.emit()" />`,
  styles: `:host { display: flex; flex-direction: column; gap: 20px; }`,
})
export class RvChampsPhrase {
  readonly phrase = model('');
  readonly confirmation = model('');
  readonly valider = output<void>();
  protected readonly quitte = signal(false);
  protected readonly aideMots = computed(() => messageMots(this.phrase()));
  protected readonly differentes = computed(() =>
    this.quitte() && this.confirmation() && this.confirmation().trim() !== this.phrase().trim() ? t('ref.phrasesDifferentes') : '');
  readonly ok = computed(() => compterMots(this.phrase()) >= 1 && motsManquants(this.phrase()) === 0 && this.confirmation().trim() === this.phrase().trim());
}
