import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, input, model, output, signal, viewChildren } from '@angular/core';
import { REGLAGES } from '../config/reglages';
import { FormatCode, LONGUEUR_CODE, espacerPar4, normaliserCode } from '../coeur/utilitaires/code';

/**
 * Saisit un code. Court : 6 cases. Long : zone de texte, espace tous les 4 caractères, compteur « n / 28 ».
 * Majuscules automatiques, espaces et tirets ignorés, O → 0, I et L → 1. Le collage se répartit dans toutes les cases.
 */
@Component({
  selector: 'rv-code-saisie',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  @if (format() === 'court') {
    <div class="cases" role="group" [attr.aria-label]="libelle()" [class.secoue]="secoue()">
      @for (c of cases(); track $index) {
        <input #case class="case mono" type="text" inputmode="text" maxlength="2" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false"
          [value]="c" [disabled]="desactive()" [class.erreur]="erreur()" [class.ok]="ok()"
          [attr.aria-label]="'Caractère ' + ($index + 1) + ' sur ' + longueur()" [attr.aria-invalid]="erreur() ? 'true' : null"
          (input)="saisie($index, $event)" (keydown)="touche($index, $event)" (paste)="coller($event)" (focus)="selection($event)"
          (keydown.enter)="valider.emit()" />
      }
    </div>
  } @else {
    <div [class.secoue]="secoue()">
      <textarea #zone class="zone mono" rows="3" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false"
        [attr.aria-label]="libelle()" [value]="affichage()" [disabled]="desactive()" [class.erreur]="erreur()" [class.ok]="ok()"
        (input)="saisieLongue($event)"></textarea>
      <p class="compteur texte-aide">{{ valeur().length }} / {{ longueur() }}</p>
    </div>
  }`,
  styles: `
  :host { display: block; }
  .cases { display: flex; gap: 8px; justify-content: space-between; }
  .case { flex: 1; min-width: 0; width: 100%; height: 61px; text-align: center; font-size: 1.75rem; color: var(--r-titre); background: var(--r-surface); border: 2px solid var(--r-bord); border-radius: 18px; padding: 0; outline: none; text-transform: uppercase; }
  .case:focus { border-color: var(--r-primaire); border-width: 3px; }
  .case::selection { background: transparent; }
  .case.ok, .zone.ok { border-color: var(--r-primaire); background: var(--r-doux); }
  .case.erreur, .zone.erreur { border-color: var(--r-danger); background: var(--r-alerte-fond); color: var(--r-alerte-texte); }
  .case:disabled, .zone:disabled { opacity: .55; }
  .zone { width: 100%; resize: none; font-size: 1.5625rem; line-height: 1.5; color: var(--r-titre); background: var(--r-surface); border: 2px solid var(--r-bord); border-radius: 16px; padding: 12px 16px; text-transform: uppercase; outline: none; letter-spacing: .05em; }
  .zone:focus { border-color: var(--r-primaire); }
  .compteur { text-align: right; margin-top: 6px; }
  .secoue { animation: secoue 300ms linear; }
  @keyframes secoue { 0%,100% { transform: none; } 17% { transform: translateX(-6px); } 50% { transform: translateX(6px); } 83% { transform: translateX(-6px); } }
  `,
})
export class RvCodeSaisie {
  readonly format = input<FormatCode>(REGLAGES.FORMAT_CODE);
  /** Code normalisé saisi (sans espaces). */
  readonly valeur = model('');
  readonly libelle = input('Votre code');
  readonly erreur = input(false);
  readonly ok = input(false);
  readonly desactive = input(false);
  /** Longueur attendue ; par défaut celle du format. */
  readonly longueurFixee = input<number | null>(null);
  readonly valider = output<void>();
  /** Incrémenté à chaque erreur pour rejouer le petit mouvement horizontal. */
  readonly secousse = input(0);

  protected readonly longueur = computed(() => this.longueurFixee() ?? LONGUEUR_CODE[this.format()]);
  protected readonly cases = computed(() => Array.from({ length: this.longueur() }, (_, i) => this.valeur()[i] ?? ''));
  protected readonly affichage = computed(() => espacerPar4(this.valeur()));
  protected readonly secoue = signal(false);
  private readonly champs = viewChildren<ElementRef<HTMLInputElement>>('case');

  constructor() {
    effect(() => {
      if (this.secousse() > 0) {
        this.secoue.set(false);
        queueMicrotask(() => this.secoue.set(true));
      }
    });
  }

  private nettoyer(texte: string): string {
    return [...normaliserCode(texte)].filter((c) => REGLAGES.ALPHABET_CODE.includes(c)).join('');
  }

  private focus(i: number): void {
    const c = this.champs()[Math.max(0, Math.min(i, this.longueur() - 1))]?.nativeElement;
    c?.focus();
    c?.select();
  }

  focaliser(): void { this.focus(this.valeur().length); }

  protected selection(e: Event): void { (e.target as HTMLInputElement).select(); }

  protected saisie(i: number, e: Event): void {
    const cible = e.target as HTMLInputElement;
    const propre = this.nettoyer(cible.value);
    const tab = this.cases().slice();
    if (!propre) {
      tab[i] = '';
      cible.value = '';
      this.valeur.set(tab.join('').slice(0, this.longueur()));
      return;
    }
    // Plusieurs caractères d'un coup (collage, saisie assistée) : on répartit à partir de la case.
    [...propre].forEach((c, k) => { if (i + k < this.longueur()) tab[i + k] = c; });
    cible.value = tab[i];
    this.valeur.set(this.compacter(tab));
    this.focus(i + propre.length);
  }

  /** Garde un code « plein à gauche » : une case vide au milieu décale les suivantes. */
  private compacter(tab: string[]): string { return tab.join('').slice(0, this.longueur()); }

  protected touche(i: number, e: KeyboardEvent): void {
    const cible = e.target as HTMLInputElement;
    if (e.key === 'Backspace' && !cible.value && i > 0) {
      e.preventDefault();
      const tab = this.cases().slice();
      tab[i - 1] = '';
      this.valeur.set(this.compacter(tab));
      this.focus(i - 1);
    } else if (e.key === 'ArrowLeft') { e.preventDefault(); this.focus(i - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); this.focus(i + 1); }
  }

  protected coller(e: ClipboardEvent): void {
    e.preventDefault();
    const propre = this.nettoyer(e.clipboardData?.getData('text') ?? '').slice(0, this.longueur());
    this.valeur.set(propre);
    this.focus(propre.length);
  }

  protected saisieLongue(e: Event): void {
    const cible = e.target as HTMLTextAreaElement;
    const propre = this.nettoyer(cible.value).slice(0, this.longueur());
    this.valeur.set(propre);
    cible.value = espacerPar4(propre);
  }

}
