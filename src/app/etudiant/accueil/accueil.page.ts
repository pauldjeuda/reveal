import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { ROUTES } from '../../config/routes';
import { RvBandeauDemo } from '../../composants/rv-bandeau-demo';
import { RvBouton } from '../../composants/rv-bouton';
import { RvEntete } from '../../composants/rv-entete';
import { RvFenetreEffacer } from '../../commun/fenetre-effacer';
import { RvLogo } from '../../composants/rv-logo';
import { BrouillonStore } from '../../coeur/etat/brouillon.store';
import { ReglagesPersistants } from '../../coeur/etat/reglages-persistants';
import { SessionEtudiantStore } from '../../coeur/etat/session-etudiant.store';
import { SessionReferentStore } from '../../coeur/etat/session-referent.store';
import { CoffreLocal } from '../../coeur/services/coffre-local';
import { DossiersService } from '../../coeur/services/dossiers.service';
import { NavService } from '../../coeur/utilitaires/nav.service';
import { TextePipe } from '../../coeur/utilitaires/textes';

/** E2 (accueil) et E2b (accès gardé) : même route, autre état. Le retour met l'application en arrière-plan. */
@Component({
  selector: 'rv-accueil',
  imports: [RvBandeauDemo, RvBouton, RvEntete, RvFenetreEffacer, RvLogo, TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <div class="ecran" [class]="entree">
    <rv-entete [retour]="false" />
    @if (garde()) {
      <div class="corps centre-v">
        <rv-logo [taille]="104" [animation]="animation()" />
        <h1 class="t-ecran">{{ 'gardee.titre' | t }}</h1>
        <p class="texte-doux">{{ 'gardee.texte' | t }}</p>
      </div>
      <div class="pied">
        <rv-bouton [action]="voirConversation" [libelleEnCours]="'commun.ouverture' | t">
          @if (nouvelleReponse()) { <span class="point" aria-hidden="true"></span> {{ 'gardee.nouvelleReponse' | t }} }
          @else { {{ 'gardee.voir' | t }} }
        </rv-bouton>
        <rv-bouton variante="doux" [action]="signaler">{{ 'gardee.autre' | t }}</rv-bouton>
        <button type="button" class="lien lien-danger" (click)="fenetre.set(true)">{{ 'gardee.effacer' | t }}</button>
      </div>
    } @else {
      <div class="corps centre-v">
        <rv-logo [taille]="128" [animation]="animation()" />
        <h1 class="t-accueil">{{ 'accueil.titre' | t }}</h1>
        <p class="texte-doux gros">{{ 'accueil.texte' | t }}</p>
      </div>
      <div class="pied">
        <rv-bandeau-demo />
        <rv-bouton [action]="signaler">{{ (brouillon.existe() ? 'accueil.continuer' : 'accueil.signaler') | t }}</rv-bouton>
        <rv-bouton variante="doux" [action]="reprendre">{{ 'accueil.reprendre' | t }}</rv-bouton>
        <div class="liens">
          <button type="button" class="lien" (click)="nav.versCommun(routes.protection)">{{ 'accueil.protege' | t }}</button>
          <button type="button" class="lien lien-doux" (click)="espace()">{{ 'accueil.espaceReferent' | t }}</button>
        </div>
      </div>
    }
  </div>
  <rv-fenetre-effacer [ouvert]="fenetre()" (fermer)="fenetre.set(false)" />`,
  styles: `
  /* Texte très agrandi : tout l'écran défile, le titre n'est jamais écrasé par les boutons. */
  .ecran { overflow-y: auto; }
  .corps { flex: 1 0 auto; overflow: visible; }
  /* Centré s'il y a de la place ; sinon le haut reste atteignable (texte agrandi, petit écran). */
  .centre-v > :first-child { margin-top: auto; }
  .centre-v > :last-child { margin-bottom: auto; }
  .gros { font-size: 1.125rem; }
  .liens { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 16px; padding-top: 4px; }
  .point { display: inline-block; width: 10px; height: 10px; border-radius: 50%; background: var(--r-abricot); margin-right: 10px; }
  rv-logo { margin-left: -12px; }
  `,
})
export class AccueilPage implements OnInit {
  protected readonly nav = inject(NavService);
  protected readonly routes = ROUTES;
  protected readonly brouillon = inject(BrouillonStore);
  private readonly persistant = inject(ReglagesPersistants);
  private readonly etudiant = inject(SessionEtudiantStore);
  private readonly referent = inject(SessionReferentStore);
  private readonly coffre = inject(CoffreLocal);
  private readonly dossiers = inject(DossiersService);
  protected readonly entree = this.nav.classeEntree();
  protected readonly fenetre = signal(false);
  protected readonly garde = signal(!!this.coffre.lire());
  protected readonly nouvelleReponse = signal(false);
  /** Le coin se soulève à la première apparition de la session. */
  protected readonly animation = computed(() => (this.etudiant.logoAnime() ? 'aucune' : 'ouverture'));

  ngOnInit(): void {
    this.etudiant.logoAnime.set(true);
    this.etudiant.scanRecent.set(false);
    const acces = this.coffre.lire();
    if (acces) {
      this.dossiers.actualiser(acces.dossierId)
        .then((d) => this.nouvelleReponse.set(d.messages.some((m) => m.sens === 'referent' && !m.lu)))
        .catch(() => undefined);
    }
  }

  /** E4 si l'établissement est connu, sinon E3. Un brouillon existant reprend à la bonne étape. */
  protected readonly signaler = async (): Promise<void> => {
    const b = this.brouillon;
    if (!this.persistant.etablissement()) return this.nav.aller(ROUTES.scan);
    if (b.existe()) {
      const cible = b.etape() === 'code' ? ROUTES.codeReprise : b.aDuContenu() ? ROUTES.recit : ROUTES.referent;
      return this.nav.aller(cible);
    }
    return this.nav.aller(ROUTES.referent);
  };

  protected readonly reprendre = (): Promise<void> => this.nav.aller(ROUTES.reprendre);

  /** Ouvre la conversation sans saisir le code. */
  protected readonly voirConversation = async (): Promise<void> => {
    const acces = this.coffre.lire();
    if (!acces) return;
    try {
      const d = await this.dossiers.ouvrir(acces.code);
      this.etudiant.dossier.set(d);
      this.etudiant.garde.set(true);
      await this.nav.aller(ROUTES.dossier);
    } catch {
      await this.nav.aller(ROUTES.reprendre);
    }
  };

  /** « Espace référent » : R1 si aucun espace n'est activé sur ce téléphone, sinon R3. */
  protected espace(): void {
    this.nav.aller(this.referent.espaceActive() ? ROUTES.refDeverrouillage : ROUTES.refActivation);
  }
}
