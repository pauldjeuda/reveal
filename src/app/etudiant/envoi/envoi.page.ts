import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, effect, inject, signal } from '@angular/core';
import { REGLAGES } from '../../config/reglages';
import { ROUTES } from '../../config/routes';
import { RvBandeauDemo } from '../../composants/rv-bandeau-demo';
import { RvBouton } from '../../composants/rv-bouton';
import { RvEntete } from '../../composants/rv-entete';
import { RvEtat } from '../../composants/rv-etat';
import { RvLogo } from '../../composants/rv-logo';
import { BrouillonStore } from '../../coeur/etat/brouillon.store';
import { EnvoiService } from '../../coeur/etat/envoi.service';
import { NavService } from '../../coeur/utilitaires/nav.service';
import { mouvementReduit } from '../../coeur/utilitaires/mouvement-reduit';
import { TextePipe, t } from '../../coeur/utilitaires/textes';

const BROUILLAGE = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ0123456789';

/**
 * E7 : envoi et confirmation (étape 5 sur 5). L'animation et l'envoi démarrent ensemble.
 * La bulle ne se ferme et le texte de réussite n'apparaît que si l'envoi est confirmé.
 */
@Component({
  selector: 'rv-envoi',
  imports: [RvBandeauDemo, RvBouton, RvEntete, RvEtat, RvLogo, TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <div class="ecran" [class]="entree">
    @if (envoi.etat() === 'echec') {
      <rv-entete />
      <rv-etat icone="alerte" ton="alerte" [titre]="titreEchec()" [texte]="texteEchec()">
        <rv-bouton [action]="reessayer">{{ 'commun.reessayer' | t }}</rv-bouton>
        <rv-bouton variante="doux" [action]="revenir">{{ 'envoi.revenir' | t }}</rv-bouton>
      </rv-etat>
    } @else {
      <rv-entete [retour]="false" />
      <div class="scene">
        @if (phase() < 2) {
          <div class="carte" [class.fuit]="phase() === 1 && fuite()" aria-hidden="true">
            @for (l of lignes(); track $index) { <span class="ligne-carte" [class.brouille]="phase() === 1">{{ l }}</span> }
          </div>
        }
        <div class="bulle" [class.vue]="phase() >= 2">
          <rv-logo [taille]="144" [etat]="etatLogo()" [animation]="phase() >= 2 && !confirme() ? 'flottante' : 'aucune'" />
        </div>
        @if (!confirme()) {
          <p class="statut texte-doux" role="status">@if (lent()) { {{ (envoi.progression() > 0 && avecFichiers() ? 'envoi.pourcent' : 'envoi.enCours') | t: { n: envoi.progression() } }} }</p>
        } @else if (texteVisible()) {
          <div class="resultat">
            <h1 class="t-ecran">{{ 'envoi.titre' | t }}</h1>
            @if (demo) { <rv-bandeau-demo /> } @else { <p>{{ 'envoi.texte' | t }}</p> }
            <p class="texte-doux">{{ 'envoi.texte2' | t }}</p>
          </div>
        }
      </div>
      <p class="sr-only" role="status" aria-live="polite">{{ confirme() && texteVisible() ? ('envoi.annonce' | t) : '' }}</p>
      @if (confirme()) {
        <div class="pied"><rv-bouton [action]="terminer" [libelleEnCours]="'commun.enCours' | t">{{ 'commun.terminer' | t }}</rv-bouton></div>
      }
    }
  </div>`,
  styles: `
  .scene { flex: 1; min-height: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 24px; position: relative; }
  .carte { width: 100%; background: var(--r-surface); border: 2px solid var(--r-bord); border-radius: var(--r-rayon-carte); padding: 20px; display: flex; flex-direction: column; gap: 4px; position: absolute; top: 14%; transition: transform 400ms ease-in, opacity 400ms ease-in; }
  .carte.fuit { transform: translateY(40px) scale(.12); opacity: 0; }
  .ligne-carte { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--r-texte); }
  .ligne-carte.brouille { font-family: var(--r-police-code); font-weight: 600; color: var(--r-texte-doux); }
  .bulle { opacity: 0; transform: scale(.8); transition: opacity 300ms ease-out, transform 300ms ease-out; margin-top: 30px; }
  .bulle.vue { opacity: 1; transform: none; }
  .statut { min-height: 1.5em; }
  .resultat { display: flex; flex-direction: column; gap: 12px; text-align: center; animation: fond 400ms ease-out; }
  @keyframes fond { from { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .carte, .bulle { transition: none; } }
  `,
})
export class EnvoiPage implements OnInit {
  protected readonly demo = REGLAGES.MODE_DEMO;
  private readonly nav = inject(NavService);
  private readonly brouillon = inject(BrouillonStore);
  protected readonly envoi = inject(EnvoiService);
  protected readonly entree = this.nav.classeEntree();
  /** 0 : texte lisible ; 1 : texte brouillé ; 2 : le texte est entré dans la bulle. */
  protected readonly phase = signal(0);
  protected readonly fuite = signal(false);
  protected readonly lent = signal(false);
  protected readonly texteVisible = signal(false);
  protected readonly confirme = computed(() => this.envoi.etat() === 'confirme' && this.phase() >= 2);
  protected readonly lignes = signal<string[]>([]);
  protected readonly avecFichiers = computed(() => this.brouillon.pieces().length > 0);
  protected readonly etatLogo = computed(() => (this.confirme() ? 'envoye' : 'ouvert'));
  private clair: string[] = [];
  private readonly minuteurs: ReturnType<typeof setTimeout>[] = [];

  /** Le titre est le même quelle que soit la cause ; seul le texte change. */
  protected readonly titreEchec = computed(() => t('envoi.echecTitre'));
  protected readonly texteEchec = computed(() => t({ reseau: 'envoi.echecTexte', trop: 'envoi.trop', panne: 'envoi.panne' }[this.envoi.cause()]));

  constructor() {
    const d = inject(DestroyRef);
    // Retour pendant l'envoi : ignoré. Une fois confirmé : accueil, jamais le code. En échec : le code.
    this.nav.surRetour(() => {
      const e = this.envoi.etat();
      if (e === 'confirme') this.envoi.terminer();
      else if (e === 'echec') this.nav.aller(ROUTES.codeReprise, 'arriere');
    }, d);
    d.onDestroy(() => this.minuteurs.forEach(clearTimeout));
    effect(() => {
      // Le texte de réussite et la coche n'arrivent qu'après la fermeture du coin : 450 ms + 500 ms + 300 ms.
      if (this.confirme() && !this.texteVisible()) {
        const attente = mouvementReduit() ? 0 : 950;
        this.minuteurs.push(setTimeout(() => this.texteVisible.set(true), attente));
      }
    });
  }

  ngOnInit(): void {
    // Montre au plus les trois premières lignes du récit ; ce texte ne reste pas après l'animation.
    const texte = this.brouillon.texte();
    this.clair = texte.replace(/\s+/g, ' ').trim().match(/.{1,30}(\s|$)/g)?.slice(0, 3).map((l) => l.trim()) ?? [];
    this.lignes.set(this.clair);
    const deja = this.envoi.etat();
    if (deja === 'repos') this.envoi.lancer();
    if (deja !== 'repos' && deja !== 'envoi') { this.phase.set(2); this.lignes.set([]); this.texteVisible.set(deja === 'confirme'); return; }
    if (mouvementReduit()) { this.phase.set(2); this.lignes.set([]); }
    else {
      this.minuteurs.push(setTimeout(() => { this.phase.set(1); this.lignes.set(this.clair.map((l) => this.brouiller(l))); }, 500));
      this.minuteurs.push(setTimeout(() => this.fuite.set(true), 1000));
      this.minuteurs.push(setTimeout(() => { this.phase.set(2); this.lignes.set([]); this.clair = []; }, 1400));
    }
    this.minuteurs.push(setTimeout(() => this.lent.set(true), 3000));
  }

  /** Les lettres deviennent des caractères aléatoires ; les espaces restent. */
  private brouiller(l: string): string {
    const o = new Uint8Array(l.length);
    crypto.getRandomValues(o);
    return [...l].map((c, i) => (c === ' ' ? ' ' : BROUILLAGE[o[i] % BROUILLAGE.length])).join('');
  }

  protected readonly terminer = (): Promise<void> => this.envoi.terminer();
  /** Un nouvel essai ne crée jamais deux dossiers : même identifiant d'envoi. */
  protected readonly reessayer = async (): Promise<void> => { this.phase.set(2); this.lent.set(false); this.envoi.lancer(); this.minuteurs.push(setTimeout(() => this.lent.set(true), 3000)); };
  protected readonly revenir = (): Promise<void> => { this.envoi.reinitialiser(); return this.nav.aller(ROUTES.recit, 'arriere'); };
}
