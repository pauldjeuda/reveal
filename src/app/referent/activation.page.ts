import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal, viewChild } from '@angular/core';
import { ROUTES } from '../config/routes';
import { RvBandeauDemo } from '../composants/rv-bandeau-demo';
import { RvBouton } from '../composants/rv-bouton';
import { RvChamp } from '../composants/rv-champ';
import { RvEntete } from '../composants/rv-entete';
import { REGLAGES } from '../config/reglages';
import { SessionReferentStore } from '../coeur/etat/session-referent.store';
import { InactiviteService } from '../coeur/etat/inactivite.service';
import { CodeActivationInvalide, HorsConnexion } from '../coeur/services/erreurs';
import { EspaceReferentService } from '../coeur/services/referent.service';
import { NavService } from '../coeur/utilitaires/nav.service';
import { TextePipe, t } from '../coeur/utilitaires/textes';
import { RvChampsPhrase } from './champs-phrase';

/** R1 : activer l'espace (code d'activation remis en main propre, puis phrase secrète). Rien n'est gardé au retour. */
@Component({
  selector: 'rv-activation',
  imports: [RvBandeauDemo, RvBouton, RvChamp, RvChampsPhrase, RvEntete, TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <div class="ecran" [class]="entree">
    <rv-entete action="aucune" />
    <div class="corps">
      <h1 class="t-ecran">{{ 'ref.activationTitre' | t }}</h1>
      <p class="texte-doux">{{ 'ref.activationTexte' | t }}</p>
      @if (demo) { <rv-bandeau-demo /> }
      <rv-champ [libelle]="'ref.codeActivation' | t" [(valeur)]="code" [erreur]="erreurCode()" [dernier]="false" />
      <rv-champs-phrase [(phrase)]="phrase" [(confirmation)]="confirmation" (valider)="activer()" />
      @if (service()) { <p class="erreur" role="alert">{{ service() }}</p> }
      <button type="button" class="lien pressable" (click)="restaurer()">{{ 'ref.dejaUnEspace' | t }}</button>
    </div>
    <div class="pied"><rv-bouton [desactive]="!pret()" [action]="activer" [libelleEnCours]="'commun.activation' | t">{{ 'ref.activer' | t }}</rv-bouton></div>
  </div>`,
  styles: `.erreur { color: var(--r-alerte-texte); }`,
})
export class ActivationPage {
  private readonly nav = inject(NavService);
  private readonly espace = inject(EspaceReferentService);
  private readonly store = inject(SessionReferentStore);
  private readonly inactivite = inject(InactiviteService);
  protected readonly entree = this.nav.classeEntree();
  protected readonly demo = REGLAGES.MODE_DEMO;
  protected readonly code = signal('');
  protected readonly phrase = signal('');
  protected readonly confirmation = signal('');
  protected readonly erreurCode = signal('');
  protected readonly service = signal('');
  private readonly champs = viewChild(RvChampsPhrase);
  protected readonly pret = computed(() => this.code().trim().length > 0 && !!this.champs()?.ok());

  constructor() {
    // Retour : E2, rien n'est gardé.
    this.nav.surRetour(() => { this.vider(); this.nav.aller(ROUTES.accueil, 'arriere'); }, inject(DestroyRef));
    inject(DestroyRef).onDestroy(() => this.vider());
  }

  protected restaurer(): void { this.nav.aller(ROUTES.refRestaurer); }

  private vider(): void { this.code.set(''); this.phrase.set(''); this.confirmation.set(''); }

  protected readonly activer = async (): Promise<void> => {
    if (!this.pret()) return;
    this.erreurCode.set('');
    this.service.set('');
    try {
      const { codeSecours } = await this.espace.activer(this.code(), this.phrase());
      this.store.espaceActive.set(true);
      this.store.deverrouille.set(true);
      this.store.dossiers.set([]);
      this.store.activationEnCours.set(true);
      this.store.codeSecoursAffiche.set(codeSecours);
      this.inactivite.reinitialiser();
      this.vider();
      await this.nav.aller(ROUTES.refCodeSecours);
    } catch (e) {
      if (e instanceof CodeActivationInvalide) this.erreurCode.set(t('ref.codeActivationFaux'));
      else this.service.set(t(e instanceof HorsConnexion ? 'erreurs.pasDeConnexion' : 'erreurs.panne'));
    }
  };
}
