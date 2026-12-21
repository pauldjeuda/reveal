import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal, viewChild } from '@angular/core';
import { REGLAGES } from '../config/reglages';
import { ROUTES } from '../config/routes';
import { RvBandeauDemo } from '../composants/rv-bandeau-demo';
import { RvBouton } from '../composants/rv-bouton';
import { RvEntete } from '../composants/rv-entete';
import { InactiviteService } from '../coeur/etat/inactivite.service';
import { SessionReferentStore } from '../coeur/etat/session-referent.store';
import { CodeInconnu, HorsConnexion } from '../coeur/services/erreurs';
import { EspaceReferentService } from '../coeur/services/referent.service';
import { NavService } from '../coeur/utilitaires/nav.service';
import { TextePipe, t } from '../coeur/utilitaires/textes';
import { RvChampsPhrase } from './champs-phrase';

/** R4a : nouvelle phrase secrète, mêmes règles que R1. Enregistre, restaure puis ouvre la liste. */
@Component({
  selector: 'rv-nouvelle-phrase',
  imports: [RvBandeauDemo, RvBouton, RvChampsPhrase, RvEntete, TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <div class="ecran" [class]="entree">
    <rv-entete action="aucune" />
    <div class="corps">
      <h1 class="t-ecran">{{ 'ref.nouvellePhraseTitre' | t }}</h1>
      <p class="texte-doux">{{ 'ref.nouvellePhraseTexte' | t }}</p>
      @if (demo) { <rv-bandeau-demo /> }
      <rv-champs-phrase [(phrase)]="phrase" [(confirmation)]="confirmation" (valider)="enregistrer()" />
      @if (erreur()) { <p class="erreur" role="alert">{{ erreur() }}</p> }
    </div>
    <div class="pied"><rv-bouton [desactive]="!pret()" [action]="enregistrer" [libelleEnCours]="'commun.preparation' | t">{{ 'ref.enregistrer' | t }}</rv-bouton></div>
  </div>`,
  styles: `.erreur { color: var(--r-alerte-texte); }`,
})
export class NouvellePhrasePage {
  private readonly nav = inject(NavService);
  private readonly espace = inject(EspaceReferentService);
  private readonly store = inject(SessionReferentStore);
  private readonly inactivite = inject(InactiviteService);
  protected readonly entree = this.nav.classeEntree();
  protected readonly demo = REGLAGES.MODE_DEMO;
  protected readonly phrase = signal('');
  protected readonly confirmation = signal('');
  protected readonly erreur = signal('');
  private readonly champs = viewChild(RvChampsPhrase);
  protected readonly pret = computed(() => !!this.champs()?.ok());

  constructor() {
    const d = inject(DestroyRef);
    this.nav.surRetour(() => this.nav.aller(ROUTES.refRestaurer, 'arriere'), d);
    d.onDestroy(() => { this.phrase.set(''); this.confirmation.set(''); });
  }

  protected readonly enregistrer = async (): Promise<void> => {
    const code = this.store.restauration();
    if (!this.pret() || !code) return;
    this.erreur.set('');
    try {
      await this.espace.restaurer(code, this.phrase());
      this.store.dossiers.set(await this.espace.lister());
      this.store.espaceActive.set(true);
      this.store.desactive.set(false);
      this.store.deverrouille.set(true);
      this.store.restauration.set(null);
      this.store.derniereVerification.set(new Date());
      this.inactivite.reinitialiser();
      await this.nav.aller(ROUTES.refDossiers);
    } catch (e) {
      if (e instanceof CodeInconnu) { this.store.restauration.set(null); await this.nav.aller(ROUTES.refRestaurer, 'arriere'); }
      else this.erreur.set(t(e instanceof HorsConnexion ? 'erreurs.pasDeConnexion' : 'erreurs.panne'));
    }
  };
}
