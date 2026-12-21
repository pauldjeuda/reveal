import { ChangeDetectionStrategy, Component, ElementRef, computed, input, model, output, signal, viewChild } from '@angular/core';
import { TextePipe } from '../coeur/utilitaires/textes';
import { RvIcone } from './rv-icone';

let n = 0;

/** Champ : libellé visible, aide, erreur, bouton « Afficher / Cacher » pour les phrases. */
@Component({
  selector: 'rv-champ',
  imports: [TextePipe, RvIcone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <label class="lib" [attr.for]="id">{{ libelle() }}</label>
  <div class="zone" [class.erreur]="!!erreur()" [class.focus]="focus()">
    @if (lignes() > 1) {
      <textarea #champ [id]="id" [rows]="lignes()" [value]="valeur()" [placeholder]="placeholder()" [attr.maxlength]="max()"
        autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="enter"
        [attr.aria-invalid]="erreur() ? 'true' : null" [attr.aria-describedby]="descr()"
        (input)="saisie($event)" (focus)="focus.set(true)" (blur)="focus.set(false); sortie()"></textarea>
    } @else {
      <input #champ [id]="id" [type]="visible() ? 'text' : type()" [value]="valeur()" [placeholder]="placeholder()" [attr.maxlength]="max()"
        autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" [attr.enterkeyhint]="touche()"
        [attr.aria-invalid]="erreur() ? 'true' : null" [attr.aria-describedby]="descr()"
        (input)="saisie($event)" (focus)="focus.set(true)" (blur)="focus.set(false); sortie()" (keydown.enter)="valider.emit()" />
    }
    @if (type() === 'password') {
      <button type="button" class="afficher pressable" (click)="visible.set(!visible())" [attr.aria-pressed]="visible()">
        {{ (visible() ? 'commun.cacher' : 'commun.afficher') | t }}
      </button>
    }
  </div>
  @if (aide() && !erreur()) { <p class="aide" [id]="id + 'a'">{{ aide() }}</p> }
  @if (erreur()) { <p class="err" [id]="id + 'e'" role="alert"><rv-icone nom="alerte" [taille]="18" /> {{ erreur() }}</p> }`,
  styles: `
  :host { display: block; }
  .lib { display: block; font-weight: 700; margin-bottom: 8px; color: var(--r-texte); }
  .zone { display: flex; align-items: center; background: var(--r-surface); border: 2px solid var(--r-bord-champ); border-radius: var(--r-rayon-champ); }
  .zone.focus { border-color: var(--r-primaire); }
  .zone.erreur { border-color: var(--r-danger); }
  input, textarea { flex: 1; min-width: 0; border: 0; background: transparent; color: var(--r-texte); font: inherit; font-size: 1.0625rem; padding: 14px 16px; min-height: 56px; outline: none; resize: none; border-radius: var(--r-rayon-champ); }
  textarea { line-height: 1.5; }
  ::placeholder { color: var(--r-texte-aide); opacity: 1; }
  .afficher { background: none; border: 0; color: var(--r-titre); font-weight: 700; min-height: 48px; padding: 0 16px; cursor: pointer; text-decoration: underline; }
  .aide { color: var(--r-texte-aide); font-size: .9375rem; margin-top: 8px; }
  .err { color: var(--r-alerte-texte); font-size: .9375rem; margin-top: 8px; display: flex; gap: 6px; align-items: flex-start; }
  :host(.secoue) .zone { animation: secoue 300ms linear; }
  @keyframes secoue { 0%,100% { transform: none; } 17% { transform: translateX(-6px); } 50% { transform: translateX(6px); } 83% { transform: translateX(-6px); } }
  `,
})
export class RvChamp {
  protected readonly id = `rvc${++n}`;
  readonly libelle = input.required<string>();
  readonly valeur = model('');
  readonly aide = input('');
  readonly erreur = input('');
  readonly type = input<'text' | 'password'>('text');
  readonly placeholder = input('');
  readonly lignes = input(1);
  readonly max = input<number | null>(null);
  readonly dernier = input(true);
  readonly valider = output<void>();
  readonly sortieChamp = output<void>();
  protected readonly visible = signal(false);
  protected readonly focus = signal(false);
  private readonly champ = viewChild<ElementRef<HTMLInputElement | HTMLTextAreaElement>>('champ');
  protected readonly touche = computed(() => (this.dernier() ? 'done' : 'next'));
  protected readonly descr = computed(() => (this.erreur() ? this.id + 'e' : this.aide() ? this.id + 'a' : null));

  protected saisie(e: Event): void {
    this.valeur.set((e.target as HTMLInputElement).value);
  }
  protected sortie(): void { this.sortieChamp.emit(); }
  focaliser(): void { this.champ()?.nativeElement.focus(); }
}

