import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { REGLAGES } from '../../config/reglages';
import { ROUTES } from '../../config/routes';
import { RvBouton } from '../../composants/rv-bouton';
import { RvConseil } from '../../composants/rv-conseil';
import { RvEntete } from '../../composants/rv-entete';
import { RvFenetre } from '../../composants/rv-fenetre';
import { RvIcone } from '../../composants/rv-icone';
import { RvLecteurSon } from '../../composants/rv-lecteur-son';
import { RvPiece } from '../../composants/rv-piece';
import { ToastService } from '../../composants/rv-toast';
import { RvJoindre } from '../../commun/joindre';
import { RvVisionneuse } from '../../commun/visionneuse';
import { BrouillonStore } from '../../coeur/etat/brouillon.store';
import { JointService } from '../../coeur/etat/joint.service';
import { PieceJointe } from '../../coeur/modeles/piece-jointe';
import { NavService } from '../../coeur/utilitaires/nav.service';
import { TextePipe, t } from '../../coeur/utilitaires/textes';

/** E5 : raconter les faits (étape 3 sur 5). Le brouillon vit en mémoire vive seulement. */
@Component({
  selector: 'rv-recit',
  imports: [RvBouton, RvConseil, RvEntete, RvFenetre, RvIcone, RvLecteurSon, RvPiece, RvJoindre, RvVisionneuse, TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <div class="ecran" [class]="entree">
    <rv-entete [progression]="3" />
    <div class="corps">
      <h1 class="t-ecran" id="titre-recit">{{ 'recit.titre' | t }}</h1>
      <p class="texte-doux">{{ 'recit.intro' | t }}</p>
      <div class="zone" [class.focus]="focus()">
        <textarea class="texte" aria-labelledby="titre-recit" [placeholder]="'recit.aide' | t" [value]="brouillon.texte()" [attr.maxlength]="max"
          autocomplete="off" autocorrect="off" autocapitalize="sentences" spellcheck="false"
          (input)="saisie($event)" (focus)="focus.set(true)" (blur)="focus.set(false)"></textarea>
      </div>
      <p class="compteur" [class.rouge]="brouillon.texte().length >= 4800" aria-live="off">{{ 'recit.compteur' | t: { n: nombre() } }}</p>
      @for (p of brouillon.pieces(); track p.id) {
        <div class="piece-ligne">
          <rv-piece [piece]="p" (ouvrir)="ouvrir(p)" (retirer)="retirer(p)" />
          @if (lecture() === p.id && p.type === 'son') { <rv-lecteur-son [piece]="p" /> }
        </div>
      }
      <rv-bouton variante="doux" [desactive]="complet()" (click)="joindre.set(true)">
        <span class="joindre"><rv-icone nom="trombone" /> {{ (complet() ? 'recit.joindreMax' : 'recit.joindre') | t }}</span>
      </rv-bouton>
      @if (!focus()) { <rv-conseil>{{ 'recit.conseil' | t }}</rv-conseil> }
    </div>
    <div class="pied">
      <rv-bouton [desactive]="!brouillon.texteValide()" [action]="continuer">{{ (brouillon.texteValide() ? 'commun.continuer' : 'recit.minimum') | t }}</rv-bouton>
    </div>
  </div>

  <rv-fenetre [ouvert]="quitter()" (fermer)="quitter.set(false)">
    <span titre>{{ 'fenetreQuitter.titre' | t }}</span>
    <p>{{ 'fenetreQuitter.texte' | t }}</p>
    <div actions>
      <rv-bouton (click)="quitter.set(false)">{{ 'fenetreQuitter.rester' | t }}</rv-bouton>
      <rv-bouton variante="doux" [action]="perdre">{{ 'fenetreQuitter.quitter' | t }}</rv-bouton>
      <button type="button" class="lien lien-doux centre-lien" (click)="versReferent()">{{ 'fenetreQuitter.referent' | t }}</button>
    </div>
  </rv-fenetre>
  <rv-joindre [ouvert]="joindre()" cible="recit" [urlRetour]="routes.recit" (fermer)="joindre.set(false)" />
  <rv-visionneuse [ouvert]="!!visionnee()" [piece]="visionnee()" (fermer)="visionnee.set(null)" />`,
  styles: `
  .corps { gap: 12px; }
  .zone { flex: 1 1 140px; min-height: 140px; display: flex; background: var(--r-surface); border: 2px solid var(--r-bord-champ); border-radius: var(--r-rayon-champ); }
  .zone.focus { border-color: var(--r-primaire); }
  .texte { flex: 1; width: 100%; resize: none; border: 0; background: transparent; color: var(--r-texte); font: inherit; font-size: 1.0625rem; line-height: 1.5; padding: 16px; outline: none; border-radius: var(--r-rayon-champ); }
  .texte::placeholder { color: var(--r-texte-aide); opacity: 1; }
  .compteur { text-align: right; color: var(--r-texte-doux); font-size: 1rem; flex-shrink: 0; }
  .compteur.rouge { color: var(--r-alerte-texte); font-weight: 700; }
  .piece-ligne { display: flex; flex-direction: column; gap: 8px; flex-shrink: 0; }
  .joindre { display: inline-flex; align-items: center; gap: 10px; }
  .centre-lien { justify-content: center; }
  rv-conseil, rv-bouton { flex-shrink: 0; }
  `,
})
export class RecitPage {
  private readonly nav = inject(NavService);
  private readonly joint = inject(JointService);
  private readonly toast = inject(ToastService);
  protected readonly brouillon = inject(BrouillonStore);
  protected readonly routes = ROUTES;
  protected readonly entree = this.nav.classeEntree();
  protected readonly max = REGLAGES.RECIT_MAX;
  protected readonly focus = signal(false);
  protected readonly quitter = signal(false);
  protected readonly joindre = signal(false);
  protected readonly lecture = signal<string | null>(null);
  protected readonly visionnee = signal<PieceJointe | null>(null);
  protected readonly nombre = computed(() => new Intl.NumberFormat('fr-FR').format(this.brouillon.texte().length));
  protected readonly complet = computed(() => this.brouillon.pieces().length >= REGLAGES.PIECES_MAX);

  constructor() {
    // Retour : champ vide et aucun fichier → E4. Contenu présent → F1. Il ne fait jamais perdre un texte sans avertir.
    this.nav.surRetour(() => (this.brouillon.aDuContenu() ? this.quitter.set(true) : this.nav.aller(ROUTES.referent, 'arriere')), inject(DestroyRef));
  }

  protected saisie(e: Event): void { this.brouillon.texte.set((e.target as HTMLTextAreaElement).value.slice(0, REGLAGES.RECIT_MAX)); }

  protected ouvrir(p: PieceJointe): void {
    if (p.type === 'son') this.lecture.update((id) => (id === p.id ? null : p.id));
    else this.visionnee.set(p);
  }

  /** « Fichier retiré. Annuler » pendant 5 s. */
  protected retirer(p: PieceJointe): void {
    this.joint.retirer(p.id, 'recit');
    this.toast.montrer(t('recit.fichierRetire'), { libelle: t('commun.annuler'), faire: () => this.joint.remettre(p, 'recit') });
  }

  protected readonly continuer = (): Promise<void> => { this.brouillon.etape.set('recit'); return this.nav.aller(ROUTES.codeReprise); };
  protected readonly perdre = async (): Promise<void> => { this.brouillon.vider(); this.joint.vider(); this.quitter.set(false); await this.nav.aller(ROUTES.accueil, 'arriere'); };
  protected versReferent(): void { this.quitter.set(false); this.nav.aller(ROUTES.referent, 'arriere'); }
}
