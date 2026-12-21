import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal, viewChild } from '@angular/core';
import { REGLAGES } from '../config/reglages';
import { ROUTES } from '../config/routes';
import { RvAlerte } from '../composants/rv-alerte';
import { RvBandeauDemo } from '../composants/rv-bandeau-demo';
import { RvBouton } from '../composants/rv-bouton';
import { RvChamp } from '../composants/rv-champ';
import { RvEntete } from '../composants/rv-entete';
import { RvIcone } from '../composants/rv-icone';
import { RvLogo } from '../composants/rv-logo';
import { InactiviteService } from '../coeur/etat/inactivite.service';
import { SessionReferentStore } from '../coeur/etat/session-referent.store';
import { EspaceDesactive, HorsConnexion, PhraseIncorrecte } from '../coeur/services/erreurs';
import { EspaceReferentService } from '../coeur/services/referent.service';
import { NavService } from '../coeur/utilitaires/nav.service';
import { TextePipe, t } from '../coeur/utilitaires/textes';

/**
 * R3 : déverrouiller (+ R3a : phrase incorrecte). Attente après les échecs : 0, 0, 0, 30 s, 1 min, 5 min.
 * Le bandeau « Démonstration » reste visible : ici, rien n'est réellement protégé.
 */
@Component({
  selector: 'rv-deverrouillage',
  imports: [RvAlerte, RvBandeauDemo, RvBouton, RvChamp, RvEntete, RvIcone, RvLogo, TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <div class="ecran" [class]="entree">
    <rv-entete action="aucune" />
    <div class="corps">
      <div class="logo"><rv-logo [taille]="64" [animation]="store.logoAnime() ? 'ouverture' : 'aucune'" /></div>
      <h1 class="t-ecran">{{ 'ref.deverrouillerTitre' | t }}</h1>
      @if (demo) { <rv-bandeau-demo /> }
      @if (store.desactive()) {
        <rv-alerte type="erreur">{{ 'ref.desactive' | t }}</rv-alerte>
      } @else {
        <rv-champ #champ [class.secoue]="secousse() % 2 === 1" [libelle]="'ref.phrase' | t" type="password" [(valeur)]="phrase" [erreur]="erreur()"
          [aide]="'ref.deverrouillerAide' | t" (valider)="deverrouiller()" />
        @if (attente()) { <p class="attente" role="status"><rv-icone nom="cadenas" [taille]="18" /> {{ 'ref.nouvelEssai' | t: { s: reste() } }}</p> }
        @if (service()) { <p class="attente" role="alert">{{ service() }}</p> }
      }
      <div class="liens">
        @if (!store.espaceActive()) { <button type="button" class="lien pressable" (click)="aller(routes.refActivation)">{{ 'ref.activerEspace' | t }}</button> }
        <button type="button" class="lien pressable" (click)="aller(routes.refRestaurer)">{{ 'ref.restaurer' | t }}</button>
      </div>
    </div>
    <div class="pied">
      <rv-bouton [desactive]="!phrase().trim() || attente() || store.desactive()" [action]="deverrouiller" [libelleEnCours]="'commun.ouverture' | t">{{ 'ref.deverrouiller' | t }}</rv-bouton>
    </div>
  </div>`,
  styles: `
  .logo { display: flex; justify-content: center; padding: 8px 0; }
  .attente { color: var(--r-texte-doux); display: flex; gap: 6px; align-items: center; }
  .liens { display: flex; flex-direction: column; align-items: center; gap: 4px; }
  `,
})
export class DeverrouillagePage {
  private readonly nav = inject(NavService);
  private readonly espace = inject(EspaceReferentService);
  private readonly inactivite = inject(InactiviteService);
  protected readonly store = inject(SessionReferentStore);
  protected readonly entree = this.nav.classeEntree();
  protected readonly routes = ROUTES;
  protected readonly demo = REGLAGES.MODE_DEMO;
  protected readonly phrase = signal('');
  protected readonly erreur = signal('');
  protected readonly service = signal('');
  protected readonly secousse = signal(0);
  protected readonly maintenant = signal(Date.now());
  private readonly champ = viewChild(RvChamp);
  protected readonly attente = computed(() => this.store.attenteJusqua() > this.maintenant());
  protected readonly reste = computed(() => Math.max(0, Math.ceil((this.store.attenteJusqua() - this.maintenant()) / 1000)));

  constructor() {
    const d = inject(DestroyRef);
    this.store.logoAnime.set(false);
    this.nav.surRetour(() => this.nav.aller(ROUTES.accueil, 'arriere'), d);
    const tic = setInterval(() => this.maintenant.set(Date.now()), 500);
    d.onDestroy(() => { clearInterval(tic); this.phrase.set(''); });
  }

  protected aller(url: string): void { this.nav.aller(url); }

  protected readonly deverrouiller = async (): Promise<void> => {
    if (!this.phrase().trim() || this.attente()) return;
    this.erreur.set('');
    this.service.set('');
    try {
      await this.espace.deverrouiller(this.phrase());
      const liste = await this.espace.lister();
      this.store.dossiers.set(liste);
      this.store.espaceActive.set(true);
      this.store.deverrouille.set(true);
      this.store.echecsPhrase.set(0);
      this.store.attenteJusqua.set(0);
      this.store.derniereVerification.set(new Date());
      this.inactivite.reinitialiser();
      this.phrase.set('');
      this.store.logoAnime.set(true); // Le coin du logo se soulève.
      await new Promise((r) => setTimeout(r, 450));
      await this.nav.aller(ROUTES.refDossiers);
    } catch (e) {
      if (e instanceof EspaceDesactive) { this.store.desactive.set(true); this.phrase.set(''); }
      else if (e instanceof PhraseIncorrecte) this.echec();
      else this.service.set(t(e instanceof HorsConnexion ? 'erreurs.pasDeConnexion' : 'erreurs.panne'));
    }
  };

  private echec(): void {
    const n = this.store.echecsPhrase() + 1;
    this.store.echecsPhrase.set(n);
    const att = REGLAGES.ATTENTES_PHRASE_S;
    const s = att[Math.min(n - 1, att.length - 1)];
    if (s > 0) { this.store.attenteJusqua.set(Date.now() + s * 1000); this.maintenant.set(Date.now()); }
    this.erreur.set(t('ref.phraseIncorrecte'));
    this.phrase.set('');
    this.secousse.update((x) => x + 1);
    this.champ()?.focaliser();
  }
}
