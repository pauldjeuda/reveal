import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { REGLAGES } from '../config/reglages';
import { ROUTES } from '../config/routes';
import { RvAlerte } from '../composants/rv-alerte';
import { RvBandeauDemo } from '../composants/rv-bandeau-demo';
import { RvBouton } from '../composants/rv-bouton';
import { RvCodeSaisie } from '../composants/rv-code-saisie';
import { RvEntete } from '../composants/rv-entete';
import { InactiviteService } from '../coeur/etat/inactivite.service';
import { EspaceReferentService } from '../coeur/services/referent.service';
import { codeComplet, normaliserCode } from '../coeur/utilitaires/code';
import { NavService } from '../coeur/utilitaires/nav.service';
import { TextePipe, t } from '../coeur/utilitaires/textes';

/** R7 : paramètres. L'empreinte de la clé se compare à l'affiche ; le code de secours se vérifie sans jamais s'afficher. */
@Component({
  selector: 'rv-parametres',
  imports: [RvAlerte, RvBandeauDemo, RvBouton, RvCodeSaisie, RvEntete, TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <div class="ecran" [class]="entree">
    <rv-entete action="verrouiller" (verrouiller)="verrouiller()" />
    <div class="corps">
      <h1 class="t-ecran">{{ 'ref.paramTitre' | t }}</h1>
      @if (demo) { <rv-bandeau-demo /> }
      <section class="bloc">
        <h2>{{ 'ref.empreinte' | t }}</h2>
        <p class="empreinte mono" [attr.aria-label]="groupes().join(', ')">
          @for (g of groupes(); track $index) { <span>{{ g }}</span> }
        </p>
        <p class="texte-doux">{{ 'ref.empreinteAide' | t }}</p>
      </section>
      <section class="bloc">
        @if (!ouvert()) {
          <rv-bouton variante="doux" (click)="ouvert.set(true)">{{ 'ref.verifierSecours' | t }}</rv-bouton>
        } @else {
          <h2>{{ 'ref.verifierTitre' | t }}</h2>
          <p class="texte-doux">{{ 'ref.verifierTexte' | t }}</p>
          <rv-code-saisie [valeur]="code()" (valeurChange)="changer($event)" [erreur]="resultat() === 'faux'" [ok]="resultat() === 'bon'" [libelle]="'ref.verifierTitre' | t" (valider)="verifier()" />
          @if (resultat() === 'bon') { <rv-alerte type="info" icone="coche">{{ 'ref.verifierBon' | t }}</rv-alerte> }
          @if (resultat() === 'faux') { <rv-alerte type="erreur">{{ 'ref.verifierFaux' | t }}</rv-alerte> }
          @if (service()) { <rv-alerte type="erreur">{{ service() }}</rv-alerte> }
          <rv-bouton [desactive]="!complet()" [action]="verifier" [libelleEnCours]="'commun.enCours' | t">{{ 'ref.verifier' | t }}</rv-bouton>
        }
      </section>
    </div>
    <div class="pied"><rv-bouton [action]="retour">{{ 'ref.retourDossiers' | t }}</rv-bouton></div>
  </div>`,
  styles: `
  .bloc { display: flex; flex-direction: column; gap: 12px; } .bloc h2 { font-size: 1.1875rem; font-weight: 700; color: var(--r-titre); }
  .empreinte { display: grid; grid-template-columns: repeat(3, auto); gap: 8px 16px; justify-content: start; font-size: 1.375rem; color: var(--r-titre); background: var(--r-doux); border-radius: 16px; padding: 16px 20px; margin: 0; }
  `,
})
export class ParametresPage {
  private readonly nav = inject(NavService);
  private readonly espace = inject(EspaceReferentService);
  private readonly inactivite = inject(InactiviteService);
  protected readonly entree = this.nav.classeEntree();
  protected readonly demo = REGLAGES.MODE_DEMO;
  protected readonly ouvert = signal(false);
  protected readonly code = signal('');
  protected readonly resultat = signal<'bon' | 'faux' | null>(null);
  protected readonly service = signal('');
  protected readonly complet = computed(() => codeComplet(this.code()));
  /** 6 groupes de 4 caractères. */
  protected readonly groupes = computed(() => (this.espace.empreinte().replace(/\s/g, '').match(/.{1,4}/g) ?? []));

  constructor() {
    const d = inject(DestroyRef);
    this.nav.surRetour(() => this.retour(), d);
    d.onDestroy(() => this.code.set(''));
  }

  protected changer(v: string): void { this.code.set(normaliserCode(v)); this.resultat.set(null); }
  protected verrouiller(): void { this.inactivite.verrouiller(); }
  protected readonly retour = async (): Promise<void> => this.nav.aller(ROUTES.refDossiers, 'arriere');

  protected readonly verifier = async (): Promise<void> => {
    if (!this.complet()) return;
    this.service.set('');
    try {
      this.resultat.set((await this.espace.verifierCodeSecours(this.code())) ? 'bon' : 'faux');
    } catch {
      this.service.set(t('erreurs.panne'));
    }
  };
}
