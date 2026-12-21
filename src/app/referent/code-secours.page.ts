import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { REGLAGES } from '../config/reglages';
import { ROUTES } from '../config/routes';
import { RvBouton } from '../composants/rv-bouton';
import { RvCodeAffiche } from '../composants/rv-code-affiche';
import { RvCodeSaisie } from '../composants/rv-code-saisie';
import { RvEntete } from '../composants/rv-entete';
import { RvIcone } from '../composants/rv-icone';
import { SessionReferentStore } from '../coeur/etat/session-referent.store';
import { codesIdentiques, groupeAuHasard, groupes, normaliserCode } from '../coeur/utilitaires/code';
import { NavService } from '../coeur/utilitaires/nav.service';
import { TextePipe, t } from '../coeur/utilitaires/textes';

/**
 * R2 : code de secours. Comme E6, sans case à cocher. Le retour est bloqué : le code doit être noté.
 * Il n'est affiché que juste après l'activation, jamais depuis un écran verrouillé.
 */
@Component({
  selector: 'rv-code-secours',
  imports: [RvBouton, RvCodeAffiche, RvCodeSaisie, RvEntete, RvIcone, TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <div class="ecran" [class]="entree">
    <rv-entete [retour]="false" action="aucune" />
    <div class="corps">
      <h1 class="t-ecran">{{ 'ref.secoursTitre' | t }}</h1>
      <p class="texte-doux">{{ 'ref.secoursTexte' | t }}</p>
      <rv-code-affiche [code]="code" [format]="format" (contextmenu)="$event.preventDefault()" />
      <h2 class="recopier">{{ consigne() }}</h2>
      <rv-code-saisie [valeur]="recopie()" (valeurChange)="recopie.set($event)" [format]="court ? format : 'court'" [longueurFixee]="court ? null : 4"
        [erreur]="faux()" [ok]="verifie()" [secousse]="secousse()" [libelle]="consigne()" />
      @if (faux()) { <p class="erreur" role="alert"><rv-icone nom="alerte" [taille]="18" /> {{ messageFaux() }}</p> }
    </div>
    <div class="pied"><rv-bouton [desactive]="!verifie()" [action]="continuer">{{ 'commun.continuer' | t }}</rv-bouton></div>
  </div>`,
  styles: `
  .recopier { font-size: 1.0625rem; font-weight: 700; margin-bottom: -8px; }
  .erreur { color: var(--r-alerte-texte); display: flex; gap: 6px; align-items: flex-start; margin-top: -8px; }
  `,
})
export class CodeSecoursPage {
  private readonly nav = inject(NavService);
  private readonly store = inject(SessionReferentStore);
  protected readonly entree = this.nav.classeEntree();
  protected readonly format = REGLAGES.FORMAT_CODE;
  protected readonly court = REGLAGES.FORMAT_CODE === 'court';
  protected readonly code = this.store.codeSecoursAffiche() ?? '';
  protected readonly recopie = signal('');
  protected readonly secousse = signal(0);
  private readonly groupe = groupeAuHasard();
  private readonly attendu = computed(() => (this.court ? normaliserCode(this.code) : groupes(this.code, 'long')[this.groupe]));
  private readonly longueur = this.court ? 6 : 4;
  protected readonly verifie = computed(() => this.recopie().length === this.longueur && codesIdentiques(this.recopie(), this.attendu()));
  protected readonly faux = computed(() => this.recopie().length === this.longueur && !this.verifie());

  constructor() {
    const d = inject(DestroyRef);
    this.nav.surRetour(() => undefined, d); // Retour bloqué.
    let derniere = false;
    effect(() => { const f = this.faux(); if (f && !derniere) this.secousse.update((n) => n + 1); derniere = f; });
    d.onDestroy(() => this.store.codeSecoursAffiche.set(null));
  }

  protected consigne(): string {
    if (this.court) return t('code.recopier');
    const n = this.groupe + 1;
    return t(n === 1 ? 'code.recopierGroupe1' : 'code.recopierGroupe', { n });
  }
  protected messageFaux(): string {
    if (this.court) return t('code.faux');
    const n = this.groupe + 1;
    return t(n === 1 ? 'code.fauxGroupe1' : 'code.fauxGroupe', { n });
  }

  protected readonly continuer = async (): Promise<void> => {
    if (!this.verifie()) return;
    this.store.activationEnCours.set(false);
    await this.nav.aller(ROUTES.refParametres);
  };
}
