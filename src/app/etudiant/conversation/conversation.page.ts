import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, effect, inject, signal, viewChild } from '@angular/core';
import { IonContent, IonRefresher, IonRefresherContent } from '@ionic/angular';
import { REGLAGES } from '../../config/reglages';
import { ROUTES } from '../../config/routes';
import { RvAlerte } from '../../composants/rv-alerte';
import { RvBandeauDemo } from '../../composants/rv-bandeau-demo';
import { RvBouton } from '../../composants/rv-bouton';
import { RvBulle } from '../../composants/rv-bulle';
import { RvChamp } from '../../composants/rv-champ';
import { RvComposeur } from '../../composants/rv-composeur';
import { RvEntete } from '../../composants/rv-entete';
import { RvEtiquette } from '../../composants/rv-etiquette';
import { RvFenetre } from '../../composants/rv-fenetre';
import { RvPiece } from '../../composants/rv-piece';
import { ToastService } from '../../composants/rv-toast';
import { RvFenetreEffacer } from '../../commun/fenetre-effacer';
import { RvJoindre } from '../../commun/joindre';
import { RvVisionneuse } from '../../commun/visionneuse';
import { JointService } from '../../coeur/etat/joint.service';
import { ReseauService } from '../../coeur/etat/reseau.service';
import { SessionEtudiantStore } from '../../coeur/etat/session-etudiant.store';
import { Dossier } from '../../coeur/modeles/dossier';
import { Message } from '../../coeur/modeles/message';
import { PieceJointe } from '../../coeur/modeles/piece-jointe';
import { DossiersService } from '../../coeur/services/dossiers.service';
import { HorsConnexion } from '../../coeur/services/erreurs';
import { dateLongue, joursRestants, memeJour, separateurJour } from '../../coeur/utilitaires/duree';
import { NavService } from '../../coeur/utilitaires/nav.service';
import { TextePipe, t } from '../../coeur/utilitaires/textes';

type Element =
  | { type: 'jour'; cle: string; texte: string }
  | { type: 'msg'; cle: string; m: Message }
  | { type: 'manquant'; cle: string }
  | { type: 'identite'; cle: string; texte: string };

/**
 * E9 : conversation (+ E9a sans réponse, E9b alertes, E9c dossier clos).
 * Les messages ne restent en mémoire que le temps de la conversation, sauf accès gardé.
 */
@Component({
  selector: 'rv-conversation',
  imports: [IonContent, IonRefresher, IonRefresherContent, RvAlerte, RvBandeauDemo, RvBouton, RvBulle, RvChamp, RvComposeur, RvEntete, RvEtiquette, RvFenetre, RvFenetreEffacer, RvJoindre, RvPiece, RvVisionneuse, TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <div class="ecran" [class]="entree">
    <rv-entete />
    <div class="titre-ligne"><h1 class="t-conv">{{ 'conversation.titre' | t }}</h1><rv-etiquette [statut]="dossier()!.statut" /></div>
    @if (demo) { <rv-bandeau-demo /> } @else { <p class="chiffre texte-doux">{{ 'conversation.chiffre' | t }}</p> }
    @if (!reseau.enLigne()) { <rv-alerte type="info" icone="horsligne">{{ 'conversation.horsLigne' | t }}</rv-alerte> }
    <ion-content #contenu [scrollEvents]="true" (ionScroll)="surDefilement()">
      <ion-refresher slot="fixed" (ionRefresh)="tirer($event)"><ion-refresher-content></ion-refresher-content></ion-refresher>
      <div class="fil" role="log" aria-live="polite" [attr.aria-label]="'conversation.titre' | t">
        @for (e of elements(); track e.cle) {
          @switch (e.type) {
            @case ('jour') { <p class="jour">{{ e.texte }}</p> }
            @case ('manquant') { <rv-alerte type="info">{{ 'conversation.manquant' | t }}</rv-alerte> }
            @case ('identite') { <p class="jour identite">{{ e.texte }}</p> }
            @case ('msg') { <div [id]="'m-' + e.m.id"><rv-bulle [message]="e.m" (reessayer)="reessayer(e.m)" (ouvrirPiece)="visionnee.set($event)" /></div> }
          }
        }
        @if (sansReponse()) {
          <div class="vide" role="status"><h2>{{ 'conversation.videTitre' | t }}</h2><p class="texte-doux">{{ 'conversation.videTexte' | t }}</p></div>
        }
        @if (dossier()!.statut === 'clos') { <rv-alerte type="info" icone="info">{{ close() }}</rv-alerte> }
      </div>
    </ion-content>
    @if (pastille()) { <button type="button" class="pastille pressable" (click)="descendre()">{{ 'commun.nouveauMessage' | t }}</button> }
    <div class="bas">
      @if (!dossier()!.identite) { <rv-bouton variante="contour" (click)="reveler.set(true)">{{ 'conversation.reveler' | t }}</rv-bouton> }
      @for (p of joint.enAttente(); track p.id) { <rv-piece [piece]="p" (ouvrir)="visionnee.set(p)" (retirer)="retirerPiece(p)" /> }
      <rv-composeur [valeur]="session.messageEnCours()" (valeurChange)="session.messageEnCours.set($event)" [peutEnvoyer]="peutEnvoyer()" [joindreDesactive]="joint.complet('conversation')"
        [placeholder]="(dossier()!.statut === 'clos' ? 'conversation.closPlaceholder' : 'conversation.placeholder') | t" (envoyer)="envoyer()" (joindre)="joindre.set(true)" />
      <button type="button" class="lien lien-danger" (click)="effacer.set(true)">{{ 'conversation.effacer' | t }}</button>
    </div>
  </div>

  <rv-fenetre [ouvert]="reveler()" (fermer)="reveler.set(false)">
    <span titre>{{ 'reveler.titre' | t }}</span>
    <p>{{ 'reveler.texte' | t }}</p>
    <rv-champ [libelle]="'reveler.libelle' | t" [(valeur)]="nom" (valider)="donnerNom()" />
    <div actions>
      <rv-bouton variante="doux" (click)="reveler.set(false)">{{ 'reveler.rester' | t }}</rv-bouton>
      <rv-bouton [desactive]="nom().trim().length < 2" [action]="donnerNom" [libelleEnCours]="'commun.envoiEnCours' | t">{{ 'reveler.envoyer' | t }}</rv-bouton>
    </div>
  </rv-fenetre>
  <rv-fenetre-effacer [ouvert]="effacer()" (fermer)="effacer.set(false)" />
  <rv-joindre [ouvert]="joindre()" cible="conversation" [urlRetour]="routes.dossier" (fermer)="joindre.set(false)" />
  <rv-visionneuse [ouvert]="!!visionnee()" [piece]="visionnee()" (fermer)="visionnee.set(null)" />`,
  styles: `
  /* Texte très agrandi : l'écran défile plutôt que d'écraser le fil des messages. */
  .ecran { gap: 10px; overflow-y: auto; }
  .titre-ligne { flex-wrap: wrap; display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-shrink: 0; }
  .chiffre { text-align: center; flex-shrink: 0; }
  ion-content { --background: transparent; --padding-start: 0; --padding-end: 0; flex: 1 0 40%; min-height: 160px; display: block; position: relative; }
  .fil { display: flex; flex-direction: column; gap: 12px; padding: 4px 0 8px; }
  .jour { text-align: center; color: var(--r-texte-doux); font-size: .9375rem; }
  .identite { font-style: normal; background: var(--r-doux); border-radius: 12px; padding: 8px 12px; }
  .vide { text-align: center; padding: 24px 8px; display: flex; flex-direction: column; gap: 8px; } .vide h2 { font-size: 1.25rem; font-weight: 700; color: var(--r-titre); }
  .bas { display: flex; flex-direction: column; gap: 10px; flex-shrink: 0; }
  .pastille { position: absolute; left: 50%; transform: translateX(-50%); bottom: 190px; z-index: 10; border: 0; border-radius: 22px; min-height: 44px; padding: 0 18px; background: var(--r-primaire); color: var(--r-sur-primaire); font-weight: 700; box-shadow: 0 2px 8px rgba(0,0,0,.25); cursor: pointer; }
  `,
})
export class ConversationPage implements OnInit {
  private readonly nav = inject(NavService);
  private readonly dossiers = inject(DossiersService);
  private readonly toast = inject(ToastService);
  protected readonly session = inject(SessionEtudiantStore);
  protected readonly joint = inject(JointService);
  protected readonly reseau = inject(ReseauService);
  protected readonly routes = ROUTES;
  protected readonly entree = this.nav.classeEntree();
  protected readonly demo = REGLAGES.MODE_DEMO;
  protected readonly dossier = this.session.dossier;
  protected readonly reveler = signal(false);
  protected readonly effacer = signal(false);
  protected readonly joindre = signal(false);
  protected readonly visionnee = signal<PieceJointe | null>(null);
  protected readonly nom = signal('');
  protected readonly pastille = signal(false);
  private readonly contenu = viewChild(IonContent);
  private auFond = true;
  private suite = 0;

  protected readonly peutEnvoyer = computed(() => this.session.messageEnCours().trim().length > 0 || this.joint.enAttente().length > 0);
  protected readonly sansReponse = computed(() => !!this.dossier() && this.dossier()!.statut !== 'clos' && !this.dossier()!.messages.some((m) => m.sens === 'referent'));
  protected readonly close = computed(() => {
    const d = this.dossier();
    const n = d?.closLe ? joursRestants(d.closLe, REGLAGES.CONSERVATION_CLOS_J) : REGLAGES.CONSERVATION_CLOS_J;
    return t(n <= 1 ? 'conversation.close1' : 'conversation.close', { n });
  });

  /** Séparateurs de jour, messages, alertes de numéro manquant, ligne d'identité. */
  protected readonly elements = computed<Element[]>(() => {
    const d = this.dossier();
    if (!d) return [];
    const liste = [...d.messages].sort((a, b) => a.numero - b.numero || a.le.getTime() - b.le.getTime());
    const sortie: Element[] = [];
    let identiteMise = !d.identiteLe;
    const ajouterIdentite = (): void => {
      identiteMise = true;
      sortie.push({ type: 'identite', cle: 'identite', texte: t('conversation.identiteDonnee', { d: dateLongue(d.identiteLe!) }) });
    };
    liste.forEach((m, i) => {
      if (!identiteMise && m.le > d.identiteLe!) ajouterIdentite();
      const prec = liste[i - 1];
      if (!prec || !memeJour(prec.le, m.le)) sortie.push({ type: 'jour', cle: `j-${m.le.toDateString()}-${m.id}`, texte: separateurJour(m.le) });
      if (prec && m.numero - prec.numero > 1) sortie.push({ type: 'manquant', cle: `x-${m.id}` });
      sortie.push({ type: 'msg', cle: m.id, m });
    });
    if (!identiteMise) ajouterIdentite();
    return sortie;
  });

  constructor() {
    const d = inject(DestroyRef);
    this.nav.surRetour(() => this.quitter(), d);
    // Actualisation toutes les 20 s quand l'écran est visible.
    const tic = setInterval(() => { if (!document.hidden) this.actualiser(); }, REGLAGES.ACTUALISATION_CONVERSATION_S * 1000);
    d.onDestroy(() => clearInterval(tic));
    // Hors connexion : les envois en attente reprennent seuls au retour du réseau.
    effect(() => { if (this.reseau.enLigne()) this.reprendreEnAttente(); });
  }

  ngOnInit(): void {
    const dos = this.dossier();
    if (!dos) return;
    // Défile jusqu'au premier message non lu, sinon en bas.
    const premier = dos.messages.find((m) => m.sens === 'referent' && !m.lu);
    setTimeout(() => (premier ? this.versMessage(premier.id) : this.descendre(false)), 80);
    this.dossiers.marquerLus(dos.id).catch(() => undefined);
  }

  private async versMessage(id: string): Promise<void> {
    const el = document.getElementById(`m-${id}`);
    const c = await this.contenu()?.getScrollElement();
    if (el && c) c.scrollTo({ top: Math.max(0, el.offsetTop - 16), behavior: 'auto' });
  }

  protected async descendre(doux = true): Promise<void> {
    await this.contenu()?.scrollToBottom(doux ? 250 : 0);
    this.pastille.set(false);
    this.auFond = true;
  }

  protected async surDefilement(): Promise<void> {
    const c = await this.contenu()?.getScrollElement();
    if (!c) return;
    this.auFond = c.scrollHeight - c.scrollTop - c.clientHeight < 80;
    if (this.auFond) this.pastille.set(false);
  }

  /** Quitter : les messages sortent de la mémoire (sauf accès gardé, qui ne garde que le code). */
  private quitter(): void {
    this.session.quitterConversation();
    this.joint.vider();
    this.nav.aller(ROUTES.accueil, 'arriere');
  }

  protected async tirer(e: Event): Promise<void> {
    await this.actualiser();
    (e as CustomEvent).detail?.complete?.();
    (e.target as { complete?: () => void }).complete?.();
  }

  /** Fusionne la version du serveur avec les envois locaux qui n'y sont pas encore. */
  private async actualiser(): Promise<void> {
    const d = this.dossier();
    if (!d) return;
    try {
      const frais: Dossier = await this.dossiers.actualiser(d.id);
      const locaux = d.messages.filter((m) => m.id.startsWith('local-') && m.etat !== 'envoye');
      const avant = d.messages.filter((m) => m.sens === 'referent').length;
      const apres = frais.messages.filter((m) => m.sens === 'referent').length;
      this.session.dossier.set({ ...frais, messages: [...frais.messages, ...locaux] });
      if (apres > avant) {
        if (this.auFond) setTimeout(() => this.descendre(), 50);
        else this.pastille.set(true);
        this.dossiers.marquerLus(d.id).catch(() => undefined);
      }
    } catch { /* hors connexion : le bandeau l'indique, on réessaiera */ }
  }

  protected retirerPiece(p: PieceJointe): void {
    this.joint.retirer(p.id, 'conversation');
    this.toast.montrer(t('recit.fichierRetire'), { libelle: t('commun.annuler'), faire: () => this.joint.remettre(p, 'conversation') });
  }

  /** Bulle immédiate « Envoi… », puis l'heure. Champ vidé, défilement en bas. */
  protected envoyer(): void {
    const d = this.dossier();
    if (!d || !this.peutEnvoyer()) return;
    const texte = this.session.messageEnCours().trim();
    const pieces = this.joint.enAttente();
    const local: Message = { id: `local-${++this.suite}`, sens: 'etudiant', numero: d.messages.reduce((n, m) => Math.max(n, m.numero), 0) + 1, texte, le: new Date(), etat: 'envoi', pieces, lu: true };
    this.session.dossier.set({ ...d, messages: [...d.messages, local], statut: d.statut === 'clos' ? 'en_cours' : d.statut, closLe: d.statut === 'clos' ? undefined : d.closLe });
    this.session.messageEnCours.set('');
    this.joint.enAttente.set([]);
    setTimeout(() => this.descendre(), 30);
    this.transmettre(local);
  }

  private async transmettre(local: Message): Promise<void> {
    const d = this.dossier();
    if (!d) return;
    if (!this.reseau.enLigne()) return; // reprise automatique au retour du réseau
    try {
      const envoye = await this.dossiers.envoyer(d.id, local.texte, local.pieces);
      this.remplacer(local.id, { ...envoye, le: envoye.le, etat: 'envoye' });
    } catch (e) {
      if (e instanceof HorsConnexion) return;
      this.remplacer(local.id, { ...local, etat: 'echec' });
    }
  }

  private remplacer(id: string, m: Message): void {
    this.session.dossier.update((d) => (d ? { ...d, messages: d.messages.map((x) => (x.id === id ? { ...m, id } : x)) } : d));
  }

  private reprendreEnAttente(): void {
    const d = this.session.dossier();
    d?.messages.filter((m) => m.id.startsWith('local-') && m.etat === 'envoi').forEach((m) => this.transmettre(m));
  }

  /** « Non envoyé. Réessayer » : l'appui relance. */
  protected reessayer(m: Message): void {
    this.remplacer(m.id, { ...m, etat: 'envoi' });
    this.transmettre({ ...m, etat: 'envoi' });
  }

  protected readonly donnerNom = async (): Promise<void> => {
    const d = this.dossier();
    const nom = this.nom().trim();
    if (!d || nom.length < 2) return;
    await this.dossiers.revelerIdentite(d.id, nom);
    this.session.dossier.set({ ...d, identite: nom, identiteLe: new Date() });
    this.reveler.set(false);
    this.nom.set('');
  };
}
