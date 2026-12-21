import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, effect, inject, signal, viewChild } from '@angular/core';
import { REGLAGES } from '../config/reglages';
import { ROUTES } from '../config/routes';
import { RvBouton } from '../composants/rv-bouton';
import { RvCodeSaisie } from '../composants/rv-code-saisie';
import { RvEntete } from '../composants/rv-entete';
import { RvEtat } from '../composants/rv-etat';
import { RvIcone } from '../composants/rv-icone';
import { SessionReferentStore } from '../coeur/etat/session-referent.store';
import { HorsConnexion } from '../coeur/services/erreurs';
import { EspaceReferentService } from '../coeur/services/referent.service';
import { codeComplet, normaliserCode } from '../coeur/utilitaires/code';
import { NavService } from '../coeur/utilitaires/nav.service';
import { TextePipe, t } from '../coeur/utilitaires/textes';

/** R4 : restaurer avec le code de secours. Comme E8 : 5 essais, puis 60 s de pause. Le code n'est jamais affiché. */
@Component({
  selector: 'rv-restaurer',
  imports: [RvBouton, RvCodeSaisie, RvEntete, RvEtat, RvIcone, TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <div class="ecran" [class]="entree">
    <rv-entete action="aucune" />
    @if (service()) {
      <rv-etat [icone]="service() === 'reseau' ? 'horsligne' : 'alerte'" ton="alerte" [titre]="(service() === 'reseau' ? 'erreurs.pasDeConnexion' : 'erreurs.panne') | t">
        <rv-bouton [action]="continuer">{{ 'commun.reessayer' | t }}</rv-bouton>
      </rv-etat>
    } @else {
      <div class="corps">
        <h1 class="t-ecran">{{ 'ref.restaurerTitre' | t }}</h1>
        <p class="texte-doux">{{ (court ? 'ref.restaurerCourt' : 'ref.restaurerLong') | t }}</p>
        <rv-code-saisie #saisie [valeur]="code()" (valeurChange)="changer($event)" [erreur]="erreur()" [desactive]="enPause()" [secousse]="secousse()"
          [libelle]="'ref.restaurerTitre' | t" (valider)="continuer()" />
        @if (enPause()) { <p class="erreur" role="alert"><rv-icone nom="alerte" [taille]="18" /> {{ 'reprendre.pause' | t: { s: reste() } }}</p> }
        @else if (erreur()) { <p class="erreur" role="alert"><rv-icone nom="alerte" [taille]="18" /> {{ messageErreur() }}</p> }
        <p class="texte-doux">{{ 'ref.restaurerSuite' | t }}</p>
      </div>
      <div class="pied"><rv-bouton [desactive]="!complet() || enPause()" [action]="continuer" [libelleEnCours]="'commun.ouverture' | t">{{ 'commun.continuer' | t }}</rv-bouton></div>
    }
  </div>`,
  styles: `.erreur { color: var(--r-alerte-texte); display: flex; gap: 6px; align-items: flex-start; }`,
})
export class RestaurerPage implements OnInit {
  private readonly nav = inject(NavService);
  private readonly espace = inject(EspaceReferentService);
  private readonly store = inject(SessionReferentStore);
  protected readonly entree = this.nav.classeEntree();
  protected readonly court = REGLAGES.FORMAT_CODE === 'court';
  protected readonly code = signal('');
  protected readonly erreur = signal(false);
  protected readonly secousse = signal(0);
  protected readonly service = signal<'reseau' | 'panne' | null>(null);
  protected readonly maintenant = signal(Date.now());
  private readonly essais = signal(REGLAGES.ESSAIS_CODE_MAX);
  private readonly pause = signal(0);
  private readonly saisie = viewChild(RvCodeSaisie);
  protected readonly complet = computed(() => codeComplet(this.code()));
  protected readonly enPause = computed(() => this.pause() > this.maintenant());
  protected readonly reste = computed(() => Math.max(0, Math.ceil((this.pause() - this.maintenant()) / 1000)));
  protected readonly messageErreur = computed(() => t(this.essais() === 1 ? 'reprendre.inconnu1' : 'reprendre.inconnu', { n: this.essais() }));

  constructor() {
    const d = inject(DestroyRef);
    this.nav.surRetour(() => this.nav.aller(ROUTES.refDeverrouillage, 'arriere'), d);
    const tic = setInterval(() => this.maintenant.set(Date.now()), 500);
    d.onDestroy(() => { clearInterval(tic); this.code.set(''); });
    effect(() => { if (!this.enPause() && this.pause() > 0) { this.pause.set(0); this.erreur.set(false); } });
  }

  ngOnInit(): void { setTimeout(() => this.saisie()?.focaliser(), 150); }

  protected changer(v: string): void { this.code.set(normaliserCode(v)); this.erreur.set(false); }

  protected readonly continuer = async (): Promise<void> => {
    if (!this.complet() || this.enPause()) return;
    this.service.set(null);
    try {
      if (await this.espace.verifierCodeSecours(this.code())) {
        this.store.restauration.set(this.code());
        await this.nav.aller(ROUTES.refNouvellePhrase);
        return;
      }
      const restants = this.essais() - 1;
      this.erreur.set(true);
      this.secousse.update((n) => n + 1);
      if (restants <= 0) { this.essais.set(REGLAGES.ESSAIS_CODE_MAX); this.pause.set(Date.now() + REGLAGES.PAUSE_CODE_S * 1000); this.maintenant.set(Date.now()); }
      else this.essais.set(restants);
    } catch (e) {
      this.service.set(e instanceof HorsConnexion ? 'reseau' : 'panne');
    }
  };
}
