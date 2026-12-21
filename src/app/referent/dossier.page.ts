import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, computed, effect, inject, signal, viewChild } from '@angular/core';
import { IonContent } from '@ionic/angular';
import { REGLAGES } from '../config/reglages';
import { ROUTES } from '../config/routes';
import { RvAlerte } from '../composants/rv-alerte';
import { RvBouton } from '../composants/rv-bouton';
import { RvBulle } from '../composants/rv-bulle';
import { RvComposeur } from '../composants/rv-composeur';
import { RvEntete } from '../composants/rv-entete';
import { RvEtat } from '../composants/rv-etat';
import { RvEtiquette } from '../composants/rv-etiquette';
import { RvFenetre } from '../composants/rv-fenetre';
import { RvPiece } from '../composants/rv-piece';
import { ToastService } from '../composants/rv-toast';
import { RvJoindre } from '../commun/joindre';
import { RvVisionneuse } from '../commun/visionneuse';
import { InactiviteService } from '../coeur/etat/inactivite.service';
import { JointService } from '../coeur/etat/joint.service';
import { SessionReferentStore } from '../coeur/etat/session-referent.store';
import { Dossier } from '../coeur/modeles/dossier';
import { Message } from '../coeur/modeles/message';
import { PieceJointe } from '../coeur/modeles/piece-jointe';
import { HorsConnexion } from '../coeur/services/erreurs';
import { EspaceReferentService } from '../coeur/services/referent.service';
import { joursRestants, memeJour, separateurJour } from '../coeur/utilitaires/duree';
import { NavService } from '../coeur/utilitaires/nav.service';
import { TextePipe, t } from '../coeur/utilitaires/textes';

/** R6 : dossier (+ R6a : dossier clos). Le bandeau dit « Personne anonyme », ou le nom donné par l'étudiant. */
@Component({
  selector: 'rv-dossier-referent',
  imports: [IonContent, RvAlerte, RvBouton, RvBulle, RvComposeur, RvEntete, RvEtat, RvEtiquette, RvFenetre, RvJoindre, RvPiece, RvVisionneuse, TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <div class="ecran" [class]="entree">
    <rv-entete action="verrouiller" (verrouiller)="demanderVerrou()" />
    @if (erreur()) {
      <rv-etat icone="horsligne" ton="alerte" [titre]="(erreur() === 'reseau' ? 'erreurs.pasDeConnexion' : 'erreurs.panne') | t"><rv-bouton [action]="charger">{{ 'commun.reessayer' | t }}</rv-bouton></rv-etat>
    } @else if (dossier(); as d) {
      <div class="titre-ligne"><h1 class="t-conv mono">{{ 'ref.dossierN' | t: { id: d.court } }}</h1><rv-etiquette [statut]="d.statut" /></div>
      <p class="bandeau" role="status">{{ d.identite ? ('ref.nomDonne' | t: { nom: d.identite }) : ('ref.anonyme' | t) }}</p>
      <ion-content>
        <div class="fil" role="log">
          @for (e of elements(); track e.cle) {
            @if (e.jour) { <p class="jour">{{ e.jour }}</p> }
            @else if (e.manquant) { <rv-alerte type="info">{{ 'conversation.manquant' | t }}</rv-alerte> }
            @else { <rv-bulle [message]="e.m!" pointDeVue="referent" (ouvrirPiece)="visionnee.set($event)" /> }
          }
        </div>
      </ion-content>
      <div class="bas">
        @if (d.statut === 'clos') {
          <rv-alerte type="info" icone="info">{{ delai() }}</rv-alerte>
          <rv-bouton [action]="rouvrir">{{ 'ref.rouvrir' | t }}</rv-bouton>
        } @else {
          @for (p of joint.enAttente(); track p.id) { <rv-piece [piece]="p" (ouvrir)="visionnee.set(p)" (retirer)="retirerPiece(p)" /> }
          <rv-composeur [valeur]="store.reponse()" (valeurChange)="store.reponse.set($event)" [placeholder]="'ref.reponse' | t" [peutEnvoyer]="peutEnvoyer()"
            [joindreDesactive]="joint.complet('referent')" (envoyer)="envoyer()" (joindre)="joindre.set(true)" />
          @if (echecEnvoi()) { <p class="erreur" role="alert">{{ echecEnvoi() }}</p> }
          <rv-bouton variante="contour" (click)="cloturer.set(true)">{{ 'ref.cloturer' | t }}</rv-bouton>
        }
      </div>
    } @else {
      <p class="texte-doux chargement" role="status">{{ 'commun.enCours' | t }}</p>
    }
  </div>

  <rv-fenetre [ouvert]="cloturer()" (fermer)="cloturer.set(false)">
    <span titre>{{ 'cloturer.titre' | t }}</span>
    <p>{{ 'cloturer.texte' | t }}</p>
    <div actions>
      <rv-bouton [action]="confirmerCloture" [libelleEnCours]="'commun.enCours' | t">{{ 'cloturer.cloturer' | t }}</rv-bouton>
      <rv-bouton variante="doux" (click)="cloturer.set(false)">{{ 'cloturer.laisser' | t }}</rv-bouton>
    </div>
  </rv-fenetre>
  <rv-fenetre [ouvert]="verrou()" (fermer)="verrou.set(false)">
    <span titre>{{ 'ref.quitterReponse' | t }}</span>
    <p>{{ 'ref.quitterReponseTexte' | t }}</p>
    <div actions>
      <rv-bouton variante="doux" (click)="verrou.set(false)">{{ 'ref.garderReponse' | t }}</rv-bouton>
      <rv-bouton variante="danger" (click)="verrouiller()">{{ 'ref.verrouillerQuand' | t }}</rv-bouton>
    </div>
  </rv-fenetre>
  <rv-joindre [ouvert]="joindre()" cible="referent" [urlRetour]="urlDossier()" (fermer)="joindre.set(false)" />
  <rv-visionneuse [ouvert]="!!visionnee()" [piece]="visionnee()" (fermer)="visionnee.set(null)" />`,
  styles: `
  /* Texte très agrandi : l'écran défile plutôt que d'écraser le fil des messages. */
  .ecran { gap: 10px; overflow-y: auto; }
  .titre-ligne { flex-wrap: wrap; display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-shrink: 0; }
  .bandeau { flex-shrink: 0; background: var(--r-doux); color: var(--r-titre); border-radius: 12px; padding: 10px 14px; font-weight: 700; }
  ion-content { --background: transparent; flex: 1 0 40%; min-height: 160px; display: block; position: relative; }
  .fil { display: flex; flex-direction: column; gap: 12px; padding: 4px 0 8px; }
  .jour { text-align: center; color: var(--r-texte-doux); font-size: .9375rem; }
  .bas { display: flex; flex-direction: column; gap: 10px; flex-shrink: 0; }
  .erreur { color: var(--r-alerte-texte); }
  .chargement { text-align: center; padding: 48px 0; }
  `,
})
export class DossierReferentPage implements OnInit {
  @Input() id = '';
  private readonly nav = inject(NavService);
  private readonly espace = inject(EspaceReferentService);
  private readonly inactivite = inject(InactiviteService);
  private readonly toast = inject(ToastService);
  protected readonly store = inject(SessionReferentStore);
  protected readonly joint = inject(JointService);
  protected readonly entree = this.nav.classeEntree();
  protected readonly dossier = signal<Dossier | null>(null);
  protected readonly erreur = signal<'reseau' | 'panne' | null>(null);
  protected readonly echecEnvoi = signal('');
  protected readonly cloturer = signal(false);
  protected readonly verrou = signal(false);
  protected readonly joindre = signal(false);
  protected readonly visionnee = signal<PieceJointe | null>(null);
  private readonly contenu = viewChild(IonContent);
  protected readonly urlDossier = computed(() => ROUTES.refDossier(this.id));
  protected readonly peutEnvoyer = computed(() => this.store.reponse().trim().length > 0 || this.joint.enAttente().length > 0);

  protected readonly elements = computed(() => {
    const d = this.dossier();
    if (!d) return [];
    const liste = [...d.messages].sort((a, b) => a.numero - b.numero);
    const sortie: { cle: string; jour?: string; manquant?: boolean; m?: Message }[] = [];
    liste.forEach((m, i) => {
      const prec = liste[i - 1];
      if (!prec || !memeJour(prec.le, m.le)) sortie.push({ cle: `j${m.id}`, jour: separateurJour(m.le) });
      if (prec && m.numero - prec.numero > 1) sortie.push({ cle: `x${m.id}`, manquant: true });
      sortie.push({ cle: m.id, m });
    });
    return sortie;
  });
  protected readonly delai = computed(() => {
    const d = this.dossier();
    const n = d?.closLe ? joursRestants(d.closLe, REGLAGES.CONSERVATION_CLOS_J) : REGLAGES.CONSERVATION_CLOS_J;
    return t(n <= 1 ? 'ref.cloture1' : 'ref.cloture', { n });
  });

  constructor() {
    this.nav.surRetour(() => this.retourListe(), inject(DestroyRef));
    effect(() => { if (this.elements().length) setTimeout(() => this.contenu()?.scrollToBottom(0), 60); });
  }

  ngOnInit(): void { this.joint.demarrer('referent', this.urlDossier()); this.charger(); }

  protected readonly charger = async (): Promise<void> => {
    this.erreur.set(null);
    try {
      const d = await this.espace.ouvrir(this.id);
      this.dossier.set(d);
      this.majListe(d);
    } catch (e) {
      this.erreur.set(e instanceof HorsConnexion ? 'reseau' : 'panne');
    }
  };

  private majListe(d: Dossier): void {
    this.store.dossiers.update((l) => l.map((x) => (x.id === d.id ? { ...d } : x)));
  }

  private retourListe(): void {
    this.joint.vider();
    this.store.reponse.set('');
    this.nav.aller(ROUTES.refDossiers, 'arriere');
  }

  protected demanderVerrou(): void {
    if (this.store.reponse().trim() || this.joint.enAttente().length) this.verrou.set(true);
    else this.verrouiller();
  }
  protected verrouiller(): void { this.verrou.set(false); this.joint.vider(); this.inactivite.verrouiller(); }

  protected retirerPiece(p: PieceJointe): void {
    this.joint.retirer(p.id, 'referent');
    this.toast.montrer(t('recit.fichierRetire'), { libelle: t('commun.annuler'), faire: () => this.joint.remettre(p, 'referent') });
  }

  protected async envoyer(): Promise<void> {
    const d = this.dossier();
    if (!d || !this.peutEnvoyer()) return;
    const texte = this.store.reponse().trim();
    const pieces = this.joint.enAttente();
    this.echecEnvoi.set('');
    try {
      await this.espace.repondre(d.id, texte, pieces);
      this.store.reponse.set('');
      this.joint.enAttente.set([]);
      await this.charger();
    } catch (e) {
      this.echecEnvoi.set(t(e instanceof HorsConnexion ? 'erreurs.pasDeConnexion' : 'erreurs.inattendue'));
    }
  }

  protected readonly confirmerCloture = async (): Promise<void> => {
    const d = this.dossier();
    if (!d) return;
    try {
      await this.espace.changerStatut(d.id, 'clos');
    } catch { this.cloturer.set(false); this.echecEnvoi.set(t('erreurs.inattendue')); return; }
    this.cloturer.set(false);
    this.store.dossiers.set(await this.espace.lister());
    this.store.reponse.set('');
    this.joint.vider();
    await this.nav.aller(ROUTES.refDossiers, 'arriere');
    this.toast.montrer(t('cloturer.fait'), {
      libelle: t('cloturer.annuler'),
      faire: async () => { await this.espace.changerStatut(d.id, 'en_cours'); this.store.dossiers.set(await this.espace.lister()); },
    });
  };

  /** R6a : rouvre sans fenêtre de confirmation. */
  protected readonly rouvrir = async (): Promise<void> => {
    const d = this.dossier();
    if (!d) return;
    await this.espace.changerStatut(d.id, 'en_cours');
    await this.charger();
  };
}
