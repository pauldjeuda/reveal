import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { IonContent, IonRefresher, IonRefresherContent } from '@ionic/angular';
import { ROUTES } from '../config/routes';
import { RvBandeauDemo } from '../composants/rv-bandeau-demo';
import { RvBouton } from '../composants/rv-bouton';
import { RvEntete } from '../composants/rv-entete';
import { RvEtat } from '../composants/rv-etat';
import { RvEtiquette } from '../composants/rv-etiquette';
import { RvIcone } from '../composants/rv-icone';
import { REGLAGES } from '../config/reglages';
import { Filtre, SessionReferentStore } from '../coeur/etat/session-referent.store';
import { InactiviteService } from '../coeur/etat/inactivite.service';
import { Dossier } from '../coeur/modeles/dossier';
import { HorsConnexion } from '../coeur/services/erreurs';
import { EspaceReferentService } from '../coeur/services/referent.service';
import { dateLongue, heure, joursRestants } from '../coeur/utilitaires/duree';
import { NavService } from '../coeur/utilitaires/nav.service';
import { TextePipe, t } from '../coeur/utilitaires/textes';
import { nonLus, trierDossiers } from '../coeur/utilitaires/tri';

/** R5 : liste des dossiers (+ R5a : aucun dossier). Jamais d'extrait de message : quelqu'un peut regarder l'écran. */
@Component({
  selector: 'rv-dossiers',
  imports: [IonContent, IonRefresher, IonRefresherContent, RvBandeauDemo, RvBouton, RvEntete, RvEtat, RvEtiquette, RvIcone, TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <div class="ecran" [class]="entree">
    <rv-entete [retour]="false" action="verrouiller" (verrouiller)="verrouiller()" />
    <div class="titre-ligne">
      <h1 class="t-ecran">{{ 'ref.dossiers' | t }}</h1>
      <button type="button" class="reglages pressable" [attr.aria-label]="'ref.reglages' | t" (click)="parametres()"><rv-icone nom="reglages" [taille]="26" /></button>
    </div>
    @if (demo) { <rv-bandeau-demo /> }
    <div class="filtres" role="radiogroup" [attr.aria-label]="'ref.dossiers' | t">
      @for (f of filtres; track f.valeur) {
        <button type="button" role="radio" class="filtre pressable" [class.actif]="store.filtre() === f.valeur" [attr.aria-checked]="store.filtre() === f.valeur" (click)="store.filtre.set(f.valeur)">{{ f.cle | t }}</button>
      }
    </div>
    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="tirer($event)"><ion-refresher-content></ion-refresher-content></ion-refresher>
      @if (erreur()) {
        <rv-etat icone="horsligne" ton="alerte" [titre]="(erreur() === 'reseau' ? 'erreurs.pasDeConnexion' : 'erreurs.panne') | t"><rv-bouton [action]="actualiser">{{ 'commun.reessayer' | t }}</rv-bouton></rv-etat>
      } @else if (store.dossiers().length === 0) {
        <rv-etat icone="boite" [titre]="'ref.videTitre' | t" [texte]="'ref.videTexte' | t" />
      } @else if (visibles().length === 0) {
        <p class="vide texte-doux">{{ 'ref.aucunFiltre' | t }}</p>
      } @else {
        <ul class="liste">
          @for (d of visibles(); track d.id) {
            <li><button type="button" class="ligne pressable" (click)="ouvrir(d)">
              <span class="haut"><span class="id mono">{{ 'ref.dossierN' | t: { id: d.court } }}</span><rv-etiquette [statut]="d.statut" /></span>
              <span class="info" [class.fort]="nonLus(d) > 0">{{ info(d) }}</span>
            </button></li>
          }
        </ul>
      }
    </ion-content>
    <div class="bas">
      <p class="texte-doux verif" role="status">{{ verification() }}</p>
      <rv-bouton variante="doux" [action]="actualiser" [libelleEnCours]="'commun.enCours' | t">{{ 'ref.actualiser' | t }}</rv-bouton>
    </div>
  </div>`,
  styles: `
  .ecran { gap: 12px; }
  .titre-ligne { display: flex; align-items: center; justify-content: space-between; flex-shrink: 0; }
  .reglages { width: 48px; height: 48px; border-radius: 24px; border: 0; background: var(--r-doux); color: var(--r-titre); display: flex; align-items: center; justify-content: center; cursor: pointer; }
  .filtres { display: flex; gap: 6px; flex-wrap: wrap; flex-shrink: 0; }
  .filtre { min-height: 44px; padding: 0 12px; border-radius: 22px; border: 2px solid var(--r-bord-champ); background: var(--r-surface); color: var(--r-texte); font-weight: 700; font-size: .9375rem; cursor: pointer; }
  .filtre.actif { background: var(--r-primaire); border-color: var(--r-primaire); color: var(--r-sur-primaire); }
  ion-content { --background: transparent; flex: 1; min-height: 0; display: block; position: relative; }
  .liste { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 12px; }
  .ligne { width: 100%; text-align: left; display: flex; flex-direction: column; gap: 6px; padding: 18px 20px; min-height: 76px; border-radius: var(--r-rayon-carte); background: var(--r-surface); border: 2px solid var(--r-bord); color: var(--r-texte); cursor: pointer; }
  .haut { align-self: stretch; width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 12px; }
  .id { font-weight: 700; font-size: 1.125rem; color: var(--r-titre); }
  .info { text-align: left; align-self: stretch; color: var(--r-texte-doux); } .info.fort { color: var(--r-texte); font-weight: 700; }
  .vide { text-align: center; padding: 32px 8px; }
  .bas { display: flex; flex-direction: column; gap: 10px; flex-shrink: 0; align-items: stretch; }
  .verif { text-align: center; font-size: .9375rem; }
  `,
})
export class DossiersPage implements OnInit {
  private readonly nav = inject(NavService);
  private readonly espace = inject(EspaceReferentService);
  private readonly inactivite = inject(InactiviteService);
  protected readonly store = inject(SessionReferentStore);
  protected readonly entree = this.nav.classeEntree();
  protected readonly demo = REGLAGES.MODE_DEMO;
  protected readonly erreur = signal<'reseau' | 'panne' | null>(null);
  protected readonly nonLus = nonLus;
  protected readonly filtres: { valeur: Filtre; cle: string }[] = [
    { valeur: 'tous', cle: 'ref.tous' }, { valeur: 'nouveau', cle: 'etiquette.nouveau' }, { valeur: 'en_cours', cle: 'etiquette.en_cours' }, { valeur: 'clos', cle: 'etiquette.clos' },
  ];
  protected readonly visibles = computed(() => {
    const f = this.store.filtre();
    return trierDossiers(this.store.dossiers()).filter((d) => f === 'tous' || d.statut === f);
  });
  protected readonly verification = computed(() => {
    const d = this.store.derniereVerification();
    return d ? t('ref.verification', { h: heure(d) }) : '';
  });

  constructor() {
    // Retour : l'espace se verrouille avant de quitter, pour ne rien laisser en mémoire.
    this.nav.surRetour(() => { this.inactivite.verrouiller(); }, inject(DestroyRef));
  }

  ngOnInit(): void { if (!this.store.derniereVerification()) this.store.derniereVerification.set(new Date()); }

  protected info(d: Dossier): string {
    const n = nonLus(d);
    if (d.statut === 'clos') {
      const j = d.closLe ? joursRestants(d.closLe, REGLAGES.CONSERVATION_CLOS_J) : REGLAGES.CONSERVATION_CLOS_J;
      return t(j <= 1 ? 'ref.suppression1' : 'ref.suppression', { n: j });
    }
    if (n > 0) return t(n === 1 ? 'ref.nonLus1' : 'ref.nonLus', { n });
    const dernier = d.messages[d.messages.length - 1];
    if (d.statut === 'en_cours' && dernier?.sens === 'etudiant') return t('ref.attente');
    return t('ref.recuLe', { d: dateLongue(d.creeLe) });
  }

  protected ouvrir(d: Dossier): void { this.nav.aller(ROUTES.refDossier(d.id)); }
  protected parametres(): void { this.nav.aller(ROUTES.refParametres); }
  protected verrouiller(): void { this.inactivite.verrouiller(); }

  protected readonly actualiser = async (): Promise<void> => {
    this.erreur.set(null);
    try {
      this.store.dossiers.set(await this.espace.lister());
      this.store.derniereVerification.set(new Date());
    } catch (e) {
      this.erreur.set(e instanceof HorsConnexion ? 'reseau' : 'panne');
    }
  };

  protected async tirer(e: Event): Promise<void> {
    await this.actualiser();
    (e.target as { complete?: () => void }).complete?.();
  }
}
