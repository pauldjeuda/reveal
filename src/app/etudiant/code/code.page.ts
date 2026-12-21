import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { REGLAGES } from '../../config/reglages';
import { ROUTES } from '../../config/routes';
import { RvBouton } from '../../composants/rv-bouton';
import { RvCodeAffiche } from '../../composants/rv-code-affiche';
import { RvCodeSaisie } from '../../composants/rv-code-saisie';
import { RvConseil } from '../../composants/rv-conseil';
import { RvEntete } from '../../composants/rv-entete';
import { RvIcone } from '../../composants/rv-icone';
import { BrouillonStore } from '../../coeur/etat/brouillon.store';
import { CoffreLocal } from '../../coeur/services/coffre-local';
import { codesIdentiques, genererCode, groupeAuHasard, groupes, normaliserCode } from '../../coeur/utilitaires/code';
import { NavService } from '../../coeur/utilitaires/nav.service';
import { TextePipe, t } from '../../coeur/utilitaires/textes';

/**
 * E6 : code de reprise (étape 4 sur 5). Le code est généré une seule fois. Pas de bouton « Copier » :
 * le presse-papiers est lisible par d'autres applications.
 */
@Component({
  selector: 'rv-code',
  imports: [RvBouton, RvCodeAffiche, RvCodeSaisie, RvConseil, RvEntete, RvIcone, TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <div class="ecran" [class]="entree">
    <rv-entete [progression]="4" />
    <div class="corps">
      <h1 class="t-ecran">{{ 'code.titreCourt' | t }}</h1>
      <p class="texte-doux">{{ 'code.intro' | t }}</p>
      <rv-code-affiche [code]="code" [format]="format" (contextmenu)="$event.preventDefault()" />
      <h2 class="recopier" id="recopier">{{ (court ? 'code.recopier' : '') | t }}{{ court ? '' : consigneGroupe() }}</h2>
      <rv-code-saisie [valeur]="recopie()" (valeurChange)="recopie.set($event)" [format]="court ? format : 'court'" [longueurFixee]="court ? null : 4"
        [erreur]="faux()" [ok]="verifie()" [secousse]="secousse()" [libelle]="court ? 'Recopiez le code' : consigneGroupe()" />
      @if (faux()) { <p class="erreur" role="alert"><rv-icone nom="alerte" [taille]="18" /> {{ messageFaux() }}</p> }
      <button type="button" class="case" role="checkbox" [attr.aria-checked]="brouillon.garderAcces()" (click)="brouillon.garderAcces.set(!brouillon.garderAcces())">
        <span class="boite" [class.coche]="brouillon.garderAcces()">@if (brouillon.garderAcces()) { <rv-icone nom="coche" [taille]="22" /> }</span>
        <span class="txt"><span>{{ 'code.garder' | t }}</span><span class="texte-doux">{{ 'code.garderAide' | t }}</span></span>
      </button>
      @if (brouillon.garderAcces() && remplace()) { <rv-conseil>{{ 'code.remplace' | t }}</rv-conseil> }
    </div>
    <div class="pied"><rv-bouton [desactive]="!verifie()" [action]="envoyer">{{ 'code.envoyer' | t }}</rv-bouton></div>
  </div>`,
  styles: `
  .recopier { font-size: 1.0625rem; font-weight: 700; margin-bottom: -8px; }
  .erreur { color: var(--r-alerte-texte); display: flex; gap: 6px; align-items: flex-start; margin-top: -8px; }
  .case { display: flex; gap: 16px; align-items: flex-start; text-align: left; background: none; border: 0; padding: 4px 0; min-height: 48px; cursor: pointer; color: var(--r-texte); }
  .boite { width: 28px; height: 28px; flex-shrink: 0; margin-top: 2px; border-radius: 8px; border: 2px solid var(--r-bord-champ); background: var(--r-surface); display: flex; align-items: center; justify-content: center; }
  .boite.coche { background: var(--r-primaire); border-color: var(--r-primaire); color: var(--r-sur-primaire); }
  .txt { display: flex; flex-direction: column; }
  `,
})
export class CodePage {
  private readonly nav = inject(NavService);
  private readonly coffre = inject(CoffreLocal);
  protected readonly brouillon = inject(BrouillonStore);
  protected readonly entree = this.nav.classeEntree();
  protected readonly format = REGLAGES.FORMAT_CODE;
  protected readonly court = REGLAGES.FORMAT_CODE === 'court';
  /** Généré une seule fois : le même code est réaffiché si l'on revient en arrière. */
  protected readonly code = this.brouillon.assurerCode() || genererCode();
  protected readonly recopie = signal(this.brouillon.recopie());
  protected readonly secousse = signal(0);
  protected readonly groupe = signal(this.brouillon.groupeVerif() ?? groupeAuHasard());
  protected readonly remplace = computed(() => !!this.coffre.lire());
  private readonly attendu = computed(() => (this.court ? normaliserCode(this.code) : groupes(this.code, 'long')[this.groupe()]));
  private readonly longueur = computed(() => (this.court ? 6 : 4));
  protected readonly verifie = computed(() => this.recopie().length === this.longueur() && codesIdentiques(this.recopie(), this.attendu()));
  protected readonly faux = computed(() => this.recopie().length === this.longueur() && !this.verifie());

  constructor() {
    this.brouillon.groupeVerif.set(this.groupe());
    effect(() => { this.brouillon.recopie.set(this.recopie()); this.brouillon.codeVerifie.set(this.verifie()); });
    let derniere = false;
    effect(() => { const f = this.faux(); if (f && !derniere) this.secousse.update((n) => n + 1); derniere = f; });
    this.nav.surRetour(() => this.nav.aller(ROUTES.recit, 'arriere'), inject(DestroyRef)); // Le même code sera réaffiché.
  }

  protected consigneGroupe(): string {
    const n = this.groupe() + 1;
    return t(n === 1 ? 'code.recopierGroupe1' : 'code.recopierGroupe', { n });
  }
  protected messageFaux(): string {
    if (this.court) return t('code.faux');
    const n = this.groupe() + 1;
    return t(n === 1 ? 'code.fauxGroupe1' : 'code.fauxGroupe', { n });
  }

  protected readonly envoyer = async (): Promise<void> => {
    if (!this.verifie()) return;
    this.brouillon.etape.set('envoi');
    await this.nav.aller(ROUTES.envoi);
  };
}
