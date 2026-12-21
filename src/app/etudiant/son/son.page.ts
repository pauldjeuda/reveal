import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { App } from '@capacitor/app';
import { REGLAGES } from '../../config/reglages';
import { RvBouton } from '../../composants/rv-bouton';
import { RvEntete } from '../../composants/rv-entete';
import { RvEtat } from '../../composants/rv-etat';
import { RvLecteurSon } from '../../composants/rv-lecteur-son';
import { RvAlerte } from '../../composants/rv-alerte';
import { JointService } from '../../coeur/etat/joint.service';
import { PieceJointe } from '../../coeur/modeles/piece-jointe';
import { Enregistreur, ErreurMicro } from '../../coeur/utilitaires/enregistreur';
import { minutesSecondes } from '../../coeur/utilitaires/duree';
import { NavService } from '../../coeur/utilitaires/nav.service';
import { ReglagesSysteme } from '../../coeur/utilitaires/reglages-systeme';
import { PiecesJointesService } from '../../coeur/services/pieces-jointes.service';
import { TextePipe, t } from '../../coeur/utilitaires/textes';

type Etat = 'demande' | 'decompte' | 'enregistre' | 'reecoute' | 'refuse' | 'indisponible';

/** E5a : enregistrer un son (5 minutes au plus) ou filmer (60 secondes au plus). Décompte, chronomètre, ondes liées au volume réel. */
@Component({
  selector: 'rv-son',
  imports: [RvAlerte, RvBouton, RvEntete, RvEtat, RvLecteurSon, TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <div class="ecran" [class]="entree">
    <rv-entete action="aucune" />
    @switch (etat()) {
      @case ('refuse') {
        <rv-etat icone="micro" ton="alerte" [titre]="'son.micRefuse' | t" [texte]="'son.micRefuseTexte' | t">
          <rv-bouton [action]="ouvrirReglages">{{ 'commun.ouvrirReglages' | t }}</rv-bouton>
          <rv-bouton variante="doux" [action]="annuler">{{ 'commun.annuler' | t }}</rv-bouton>
        </rv-etat>
      }
      @case ('indisponible') {
        <rv-etat icone="micro" ton="alerte" [titre]="'son.micRefuse' | t"><rv-bouton variante="doux" [action]="annuler">{{ 'commun.annuler' | t }}</rv-bouton></rv-etat>
      }
      @case ('reecoute') {
        <div class="corps">
          <h1 class="t-ecran">{{ 'son.reecoute' | t }}</h1>
          @if (interrompu()) { <rv-alerte type="info" icone="info">{{ 'son.interrompu' | t }}</rv-alerte> }
          @if (erreurTexte()) { <rv-alerte>{{ erreurTexte() }}</rv-alerte> }
          @if (video()) { <video class="apercu" [src]="urlLecture()" controls playsinline></video> }
          @else if (pieceEcoute(); as p) { <rv-lecteur-son [piece]="p" /> }
          <p class="duree mono">{{ duree() }}</p>
        </div>
        <div class="pied">
          <rv-bouton [action]="ajouter" [libelleEnCours]="'commun.preparation' | t">{{ 'son.ajouter' | t }}</rv-bouton>
          <rv-bouton variante="doux" [action]="recommencer">{{ 'son.recommencer' | t }}</rv-bouton>
        </div>
      }
      @default {
        <div class="corps centre">
          <h1 class="t-ecran">{{ (video() ? 'son.videoTitre' : 'son.titre') | t }}</h1>
          @if (video()) { <video #flux class="apercu direct" muted playsinline aria-hidden="true"></video> }
          @if (etat() === 'decompte') { <p class="decompte" role="status" aria-live="assertive">{{ decompte() }}</p> }
          @if (etat() === 'enregistre') {
            <p class="texte-doux">{{ (video() ? 'son.videoEnCours' : 'son.enCours') | t }}</p>
            @if (!video()) { <p class="texte-doux">{{ 'son.avertissement' | t }}</p> }
            @if (!video()) {
              <div class="ondes" aria-hidden="true">@for (h of ondes(); track $index) { <span [style.transform]="'scaleY(' + h + ')'"></span> }</div>
            }
            <p class="chrono mono" role="timer">{{ duree() }}</p>
            <p class="texte-aide">{{ (video() ? 'son.videoLimite' : 'son.limite') | t }}</p>
            @if (bientot()) { <p class="bientot" role="status">{{ 'son.bientot' | t }}</p> }
          }
        </div>
        <div class="pied">
          <rv-bouton [desactive]="etat() !== 'enregistre'" [action]="arreter">{{ 'son.arreter' | t }}</rv-bouton>
          <rv-bouton variante="doux" [action]="annuler">{{ 'commun.annuler' | t }}</rv-bouton>
        </div>
      }
    }
  </div>`,
  styles: `
  .decompte { font-size: 5rem; font-weight: 700; color: var(--r-titre); font-family: var(--r-police-code); }
  .chrono { font-size: 2.5rem; color: var(--r-titre); }
  .ondes { display: flex; align-items: center; justify-content: center; gap: 4px; height: 72px; width: 100%; }
  .ondes span { width: 6px; height: 72px; border-radius: 3px; background: var(--r-primaire); transition: transform 80ms linear; transform-origin: center; }
  .bientot { color: var(--r-conseil-texte); background: var(--r-conseil-fond); border-radius: 12px; padding: 8px 16px; font-weight: 700; }
  .apercu { width: 100%; border-radius: 24px; background: #000; max-height: 46vh; }
  .duree { text-align: center; color: var(--r-texte-doux); }
  `,
})
export class SonPage implements OnInit {
  private readonly nav = inject(NavService);
  private readonly joint = inject(JointService);
  private readonly pieces = inject(PiecesJointesService);
  protected readonly entree = this.nav.classeEntree();
  /** « video » pour filmer, sinon son. */
  readonly type = input<string>('son');
  protected readonly video = computed(() => this.type() === 'video');
  protected readonly etat = signal<Etat>('demande');
  protected readonly decompte = signal(3);
  protected readonly interrompu = signal(false);
  protected readonly erreurTexte = signal('');
  protected readonly urlLecture = signal<string | undefined>(undefined);
  protected readonly pieceEcoute = signal<PieceJointe | null>(null);
  private readonly enr = new Enregistreur();
  private readonly flux = viewChild<ElementRef<HTMLVideoElement>>('flux');
  private resultat: { blob: Blob; dureeS: number } | null = null;
  private minuteur?: ReturnType<typeof setTimeout>;
  private readonly historique = signal<number[]>(Array(28).fill(0.08));
  protected readonly ondes = this.historique.asReadonly();
  protected readonly limiteS = computed(() => (this.video() ? REGLAGES.VIDEO_MAX_S : REGLAGES.SON_MAX_S));
  protected readonly duree = computed(() => minutesSecondes(this.etat() === 'reecoute' ? (this.resultat?.dureeS ?? 0) : this.enr.duree()));
  protected readonly bientot = computed(() => !this.video() && this.enr.duree() >= REGLAGES.SON_MAX_S - 30);

  constructor() {
    const d = inject(DestroyRef);
    this.nav.surRetour(() => this.annuler(), d);
    // Appel entrant ou arrière-plan : arrêt, et réécoute proposée au retour.
    const vis = () => { if (document.hidden && this.etat() === 'enregistre') { this.interrompu.set(true); this.arreter(); } };
    document.addEventListener('visibilitychange', vis);
    const ecoute = App.addListener('appStateChange', (s) => { if (s.isActive && this.etat() === 'refuse') this.preparer(); });
    d.onDestroy(() => {
      document.removeEventListener('visibilitychange', vis);
      ecoute.then((h) => h.remove()).catch(() => undefined);
      clearTimeout(this.minuteur);
      this.enr.annuler();
      if (this.urlLecture()) URL.revokeObjectURL(this.urlLecture()!);
    });
    // Les ondes suivent le volume réel du micro.
    const ondes = setInterval(() => { if (this.etat() === 'enregistre') this.historique.update((h) => [...h.slice(1), 0.08 + this.enr.niveau() * 0.92]); }, 90);
    d.onDestroy(() => clearInterval(ondes));
  }

  ngOnInit(): void { setTimeout(() => this.preparer(), 0); }

  private async preparer(): Promise<void> {
    this.etat.set('demande');
    this.erreurTexte.set('');
    try {
      const flux = await this.enr.preparer(this.video() ? 'video' : 'son');
      this.etat.set('decompte');
      await new Promise((r) => setTimeout(r, 0));
      this.brancherApercu(flux);
      this.decompte.set(3);
      const tic = (): void => {
        if (this.etat() !== 'decompte') return;
        if (this.decompte() <= 1) { this.demarrer(); return; }
        this.decompte.update((n) => n - 1);
        this.minuteur = setTimeout(tic, 1000);
      };
      this.minuteur = setTimeout(tic, 1000);
    } catch (e) {
      this.etat.set((e as ErreurMicro) === 'refuse' ? 'refuse' : 'indisponible');
    }
  }

  private brancherApercu(flux: MediaStream): void {
    const v = this.flux()?.nativeElement;
    if (v) { v.srcObject = flux; v.play().catch(() => undefined); }
  }

  private demarrer(): void {
    this.etat.set('enregistre');
    this.brancherApercu(this.enr.flux!);
    this.enr.commencer(this.video() ? 'video' : 'son', this.limiteS(), () => this.arreter());
  }

  /** Arrêt (manuel ou automatique à la limite) : passage à la réécoute. */
  protected readonly arreter = async (): Promise<void> => {
    if (this.etat() !== 'enregistre') return;
    this.etat.set('reecoute');
    this.resultat = await this.enr.arreter();
    this.enr.liberer();
    const { blob, dureeS } = this.resultat;
    const trop = blob.size > (this.video() ? REGLAGES.VIDEO_MAX_MO : REGLAGES.SON_MAX_MO) * 1_048_576;
    if (trop) this.erreurTexte.set(t('apercu.lourde'));
    if (this.video()) this.urlLecture.set(URL.createObjectURL(blob));
    else this.pieceEcoute.set({ id: 'ecoute', type: 'son', octets: blob.size, dureeS, blob });
  };

  protected readonly recommencer = async (): Promise<void> => {
    this.resultat = null;
    this.pieceEcoute.set(null);
    if (this.urlLecture()) { URL.revokeObjectURL(this.urlLecture()!); this.urlLecture.set(undefined); }
    this.interrompu.set(false);
    await this.preparer();
  };

  protected readonly ajouter = async (): Promise<void> => {
    if (!this.resultat || this.erreurTexte()) return;
    const p = this.video() ? this.pieces.depuisVideo(this.resultat.blob, this.resultat.dureeS) : this.pieces.depuisSon(this.resultat.blob, this.resultat.dureeS);
    this.joint.ajouter(p);
    this.enr.annuler();
    await this.joint.retourner();
  };

  /** Annuler ou retour : supprime l'enregistrement et revient à l'écran d'origine. */
  protected readonly annuler = async (): Promise<void> => {
    this.enr.annuler();
    this.resultat = null;
    await this.joint.retourner();
  };

  protected readonly ouvrirReglages = async (): Promise<void> => { await ReglagesSysteme.ouvrir().catch(() => undefined); };
}
