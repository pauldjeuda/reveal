import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, effect, inject, signal, viewChild } from '@angular/core';
import { REGLAGES } from '../../config/reglages';
import { ROUTES } from '../../config/routes';
import { RvBouton } from '../../composants/rv-bouton';
import { RvCodeSaisie } from '../../composants/rv-code-saisie';
import { RvConseil } from '../../composants/rv-conseil';
import { RvEntete } from '../../composants/rv-entete';
import { RvEtat } from '../../composants/rv-etat';
import { RvIcone } from '../../composants/rv-icone';
import { ReglagesPersistants } from '../../coeur/etat/reglages-persistants';
import { SessionEtudiantStore } from '../../coeur/etat/session-etudiant.store';
import { CodeInconnu, HorsConnexion } from '../../coeur/services/erreurs';
import { DossiersService } from '../../coeur/services/dossiers.service';
import { codeComplet, normaliserCode } from '../../coeur/utilitaires/code';
import { NavService } from '../../coeur/utilitaires/nav.service';
import { TextePipe, t } from '../../coeur/utilitaires/textes';

/** E8 : reprendre avec mon code (+ E8a code inconnu). Le message d'erreur ne dit jamais si le dossier a existé. */
@Component({
  selector: 'rv-reprendre',
  imports: [RvBouton, RvCodeSaisie, RvConseil, RvEntete, RvEtat, RvIcone, TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <div class="ecran" [class]="entree">
    <rv-entete />
    @if (service()) {
      <rv-etat [icone]="service() === 'reseau' ? 'horsligne' : 'alerte'" ton="alerte" [titre]="service() === 'reseau' ? ('commun.nonConnecte' | t) : ('erreurs.panne' | t)">
        <rv-bouton [action]="ouvrir">{{ 'commun.reessayer' | t }}</rv-bouton>
      </rv-etat>
    } @else {
      <div class="corps">
        <h1 class="t-ecran">{{ 'reprendre.titreCourt' | t }}</h1>
        <p class="texte-doux">{{ (court ? 'reprendre.introCourt' : 'reprendre.introLong') | t }}</p>
        <rv-code-saisie #saisie [valeur]="session.saisieReprise()" (valeurChange)="changer($event)" [erreur]="erreur()" [desactive]="enPause()" [secousse]="secousse()"
          [libelle]="'reprendre.libelle' | t" (valider)="ouvrir()" />
        @if (enPause()) { <p class="erreur" role="alert"><rv-icone nom="alerte" [taille]="18" /> {{ 'reprendre.pause' | t: { s: reste() } }}</p> }
        @else if (erreur()) { <p class="erreur" role="alert"><rv-icone nom="alerte" [taille]="18" /> {{ messageErreur() }}</p> }
        @if (!persistant.etablissement()) {
          <rv-conseil>{{ 'reprendre.scannerConseil' | t }} <button type="button" class="lien scanner" (click)="scanner()">{{ 'reprendre.scanner' | t }}</button></rv-conseil>
        }
      </div>
      <div class="pied">
        <rv-bouton [desactive]="!complet() || enPause()" [action]="ouvrir" [libelleEnCours]="'commun.ouverture' | t">{{ 'reprendre.ouvrir' | t }}</rv-bouton>
      </div>
    }
  </div>`,
  styles: `
  .erreur { color: var(--r-alerte-texte); display: flex; gap: 6px; align-items: flex-start; }
  .scanner { color: var(--r-conseil-texte); font-weight: 700; min-height: 40px; }
  `,
})
export class ReprendrePage implements OnInit {
  private readonly nav = inject(NavService);
  private readonly dossiers = inject(DossiersService);
  protected readonly persistant = inject(ReglagesPersistants);
  protected readonly session = inject(SessionEtudiantStore);
  protected readonly entree = this.nav.classeEntree();
  protected readonly court = REGLAGES.FORMAT_CODE === 'court';
  protected readonly erreur = signal(false);
  protected readonly secousse = signal(0);
  protected readonly service = signal<'reseau' | 'panne' | null>(null);
  protected readonly maintenant = signal(Date.now());
  private readonly saisie = viewChild(RvCodeSaisie);
  protected readonly complet = computed(() => codeComplet(this.session.saisieReprise()));
  protected readonly enPause = computed(() => this.session.pauseJusqua() > this.maintenant());
  protected readonly reste = computed(() => Math.max(0, Math.ceil((this.session.pauseJusqua() - this.maintenant()) / 1000)));
  protected readonly messageErreur = computed(() => {
    const n = this.session.essaisRestants() ?? REGLAGES.ESSAIS_CODE_MAX;
    return t(n === 1 ? 'reprendre.inconnu1' : 'reprendre.inconnu', { n });
  });

  constructor() {
    const d = inject(DestroyRef);
    this.nav.surRetour(() => this.nav.aller(ROUTES.accueil, 'arriere'), d);
    const tic = setInterval(() => this.maintenant.set(Date.now()), 500);
    d.onDestroy(() => clearInterval(tic));
    // La pause se termine d'elle-même : le champ redevient actif.
    effect(() => { if (!this.enPause() && this.session.pauseJusqua() > 0) { this.session.pauseJusqua.set(0); this.erreur.set(false); } });
  }

  /** Premier caractère actif, clavier ouvert. */
  ngOnInit(): void { setTimeout(() => this.saisie()?.focaliser(), 150); }

  protected changer(v: string): void {
    this.session.saisieReprise.set(normaliserCode(v));
    this.erreur.set(false);
  }

  protected scanner(): void {
    this.session.scanRetour.set(ROUTES.reprendre);
    this.nav.aller(ROUTES.scan);
  }

  protected readonly ouvrir = async (): Promise<void> => {
    if (!this.complet() || this.enPause()) return;
    this.service.set(null);
    try {
      const d = await this.dossiers.ouvrir(this.session.saisieReprise());
      this.session.dossier.set(d);
      this.session.garde.set(false);
      this.session.saisieReprise.set('');
      this.session.essaisRestants.set(null);
      await this.nav.aller(ROUTES.dossier);
    } catch (e) {
      if (e instanceof CodeInconnu) this.echec();
      else this.service.set(e instanceof HorsConnexion ? 'reseau' : 'panne');
    }
  };

  /** n essais avant une pause ; 5 échecs : champ bloqué 60 s avec décompte. */
  private echec(): void {
    const restants = (this.session.essaisRestants() ?? REGLAGES.ESSAIS_CODE_MAX) - 1;
    this.erreur.set(true);
    this.secousse.update((n) => n + 1);
    if (restants <= 0) {
      this.session.essaisRestants.set(null);
      this.session.pauseJusqua.set(Date.now() + REGLAGES.PAUSE_CODE_S * 1000);
      this.maintenant.set(Date.now());
    } else this.session.essaisRestants.set(restants);
  }
}
