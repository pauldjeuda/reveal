import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, OnInit, inject, signal, viewChild } from '@angular/core';
import { App } from '@capacitor/app';
import { ROUTES } from '../../config/routes';
import { RvBouton } from '../../composants/rv-bouton';
import { RvConseil } from '../../composants/rv-conseil';
import { RvEntete } from '../../composants/rv-entete';
import { RvEtat } from '../../composants/rv-etat';
import { BrouillonStore } from '../../coeur/etat/brouillon.store';
import { ReglagesPersistants } from '../../coeur/etat/reglages-persistants';
import { SessionEtudiantStore } from '../../coeur/etat/session-etudiant.store';
import { EtablissementService } from '../../coeur/services/etablissement.service';
import { LecteurQr } from '../../coeur/utilitaires/lecteur-qr';
import { NavService } from '../../coeur/utilitaires/nav.service';
import { ReglagesSysteme } from '../../coeur/utilitaires/reglages-systeme';
import { TextePipe } from '../../coeur/utilitaires/textes';

type EtatScan = 'demarrage' | 'actif' | 'lu' | 'refuse' | 'indisponible' | 'invalide';

/** E3 (+ E3a QR non reconnu, E3b appareil photo refusé). L'appareil photo n'est demandé qu'ici. */
@Component({
  selector: 'rv-scan',
  imports: [RvBouton, RvConseil, RvEntete, RvEtat, TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <div class="ecran" [class]="entree">
    <rv-entete [progression]="1" />
    @switch (etat()) {
      @case ('refuse') {
        <rv-etat icone="camera" ton="alerte" [titre]="'scan.refuseTitre' | t" [texte]="'scan.refuseTexte' | t">
          <rv-bouton [action]="ouvrirReglages">{{ 'commun.ouvrirReglages' | t }}</rv-bouton>
          <rv-bouton variante="doux" [action]="importer">{{ 'scan.importer' | t }}</rv-bouton>
        </rv-etat>
      }
      @case ('indisponible') {
        <rv-etat icone="camera" ton="alerte" [titre]="'scan.indisponibleTitre' | t" [texte]="'scan.indisponibleTexte' | t">
          <rv-bouton [action]="importer">{{ 'scan.importer' | t }}</rv-bouton>
        </rv-etat>
      }
      @case ('invalide') {
        <rv-etat icone="qr" ton="alerte" [titre]="'scan.erreurTitre' | t" [texte]="'scan.erreurTexte' | t">
          <rv-bouton [action]="relancer">{{ 'scan.relancer' | t }}</rv-bouton>
          <rv-bouton variante="doux" [action]="importer">{{ 'scan.importer' | t }}</rv-bouton>
        </rv-etat>
      }
      @default {
        <div class="corps">
          <h1 class="t-ecran">{{ 'scan.intro' | t }}</h1>
          <p class="texte-doux">{{ 'scan.introTexte' | t }}</p>
          <div class="cadre" [class.lu]="etat() === 'lu'">
            <video #video muted playsinline aria-hidden="true"></video>
            <span class="coin hg"></span><span class="coin hd"></span><span class="coin bg"></span><span class="coin bd"></span>
            @if (etat() === 'demarrage') { <p class="consigne">{{ 'scan.cadre' | t }}</p> }
          </div>
          @if (aide()) { <p class="aide texte-doux" role="status">{{ 'scan.aide' | t }}</p> }
        </div>
        <div class="pied">
          <rv-conseil>{{ 'scan.avertissement' | t }}</rv-conseil>
          <rv-bouton variante="doux" [action]="importer">{{ 'scan.importer' | t }}</rv-bouton>
        </div>
      }
    }
    <input #fichier type="file" accept="image/*" class="sr-only" tabindex="-1" aria-hidden="true" (change)="fichierChoisi($event)" />
  </div>`,
  styles: `
  .cadre { position: relative; flex: 1; min-height: 220px; border-radius: 28px; overflow: hidden; background: var(--r-scan-fond); display: flex; align-items: center; justify-content: center; }
  video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .consigne { position: relative; color: var(--r-scan-texte); text-align: center; max-width: 12em; }
  .coin { position: absolute; width: 44px; height: 44px; border: 5px solid var(--r-abricot); animation: pulse 2.4s ease-in-out infinite; transition: border-color 100ms; }
  .lu .coin { border-color: var(--r-primaire); animation: none; }
  .hg { top: 22%; left: 20%; border-right: 0; border-bottom: 0; border-top-left-radius: 22px; }
  .hd { top: 22%; right: 20%; border-left: 0; border-bottom: 0; border-top-right-radius: 22px; }
  .bg { bottom: 22%; left: 20%; border-right: 0; border-top: 0; border-bottom-left-radius: 22px; }
  .bd { bottom: 22%; right: 20%; border-left: 0; border-top: 0; border-bottom-right-radius: 22px; }
  @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: .6; } }
  .aide { text-align: center; }
  `,
})
export class ScanPage implements OnInit {
  private readonly nav = inject(NavService);
  private readonly persistant = inject(ReglagesPersistants);
  private readonly etab = inject(EtablissementService);
  private readonly session = inject(SessionEtudiantStore);
  private readonly brouillon = inject(BrouillonStore);
  protected readonly entree = this.nav.classeEntree();
  protected readonly etat = signal<EtatScan>('demarrage');
  protected readonly aide = signal(false);
  private readonly video = viewChild<ElementRef<HTMLVideoElement>>('video');
  private readonly fichier = viewChild.required<ElementRef<HTMLInputElement>>('fichier');
  private readonly lecteur = new LecteurQr();
  private minuteurAide?: ReturnType<typeof setTimeout>;

  constructor() {
    this.nav.surRetour(() => this.retour(), inject(DestroyRef));
    // Après « Ouvrir les réglages », on revérifie l'autorisation sans que l'étudiant ait à toucher quoi que ce soit.
    const ecoute = App.addListener('appStateChange', (s) => { if (s.isActive && this.etat() === 'refuse') this.demarrer(); });
    inject(DestroyRef).onDestroy(() => { this.lecteur.arreter(); clearTimeout(this.minuteurAide); ecoute.then((h) => h.remove()).catch(() => undefined); });
  }

  ngOnInit(): void { setTimeout(() => this.demarrer(), 0); }

  private retour(): void {
    this.lecteur.arreter();
    this.nav.aller(this.session.scanRetour() ?? ROUTES.accueil, 'arriere');
    this.session.scanRetour.set(null);
  }

  private async demarrer(): Promise<void> {
    const v = this.video()?.nativeElement;
    this.aide.set(false);
    clearTimeout(this.minuteurAide);
    this.etat.set('demarrage');
    // La vidéo n'existe que dans l'état de scan : on attend le prochain cycle d'affichage.
    await new Promise((r) => setTimeout(r, 0));
    const video = this.video()?.nativeElement ?? v;
    if (!video) return;
    try {
      await this.lecteur.demarrer(video, (c) => this.traiter(c));
      this.etat.set('actif');
      this.minuteurAide = setTimeout(() => this.aide.set(true), 15000);
    } catch (e) {
      this.etat.set(e === 'refuse' ? 'refuse' : 'indisponible');
    }
  }

  /** QR code Reveal lu : coins canard pendant 300 ms, puis l'écran suivant. Sans son ni vibration. */
  private traiter(contenu: string): void {
    this.lecteur.arreter();
    try {
      const e = this.etab.lireQr(contenu);
      this.etat.set('lu');
      this.persistant.memoriserEtablissement(e);
      // Un autre établissement : on ne garde pas un choix de référent qui ne lui appartient pas.
      if (!e.referents.some((r) => r.id === this.brouillon.referentId())) this.brouillon.referentId.set(undefined);
      this.session.scanRecent.set(true);
      setTimeout(() => {
        const retour = this.session.scanRetour();
        this.session.scanRetour.set(null);
        this.nav.aller(retour ?? ROUTES.referent);
      }, 300);
    } catch {
      this.etat.set('invalide');
    }
  }

  protected readonly relancer = async (): Promise<void> => { await this.demarrer(); };
  protected readonly importer = async (): Promise<void> => { this.fichier().nativeElement.click(); };
  protected readonly ouvrirReglages = async (): Promise<void> => { await ReglagesSysteme.ouvrir().catch(() => undefined); await this.demarrer(); };

  protected async fichierChoisi(e: Event): Promise<void> {
    const cible = e.target as HTMLInputElement;
    const f = cible.files?.[0];
    cible.value = '';
    if (!f) return;
    this.lecteur.arreter();
    const contenu = await LecteurQr.lireImage(f);
    if (contenu) this.traiter(contenu);
    else this.etat.set('invalide');
  }
}
