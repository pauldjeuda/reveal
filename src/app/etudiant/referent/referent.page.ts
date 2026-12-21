import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject } from '@angular/core';
import { ROUTES } from '../../config/routes';
import { RvBouton } from '../../composants/rv-bouton';
import { RvCarteReferent } from '../../composants/rv-carte-referent';
import { RvConseil } from '../../composants/rv-conseil';
import { RvEntete } from '../../composants/rv-entete';
import { BrouillonStore } from '../../coeur/etat/brouillon.store';
import { ReglagesPersistants } from '../../coeur/etat/reglages-persistants';
import { SessionEtudiantStore } from '../../coeur/etat/session-etudiant.store';
import { NavService } from '../../coeur/utilitaires/nav.service';
import { TextePipe, t } from '../../coeur/utilitaires/textes';

/** E4 : choisir le référent (étape 2 sur 5). Le titulaire est présélectionné. Nom et fonction viennent du QR code. */
@Component({
  selector: 'rv-referent',
  imports: [RvBouton, RvCarteReferent, RvConseil, RvEntete, TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <div class="ecran" [class]="entree">
    <rv-entete [progression]="2" />
    <div class="corps">
      <h1 class="t-ecran">{{ 'referent.titre' | t }}</h1>
      <p class="texte-doux">{{ 'referent.intro' | t }}</p>
      <div class="vertical" role="radiogroup" [attr.aria-label]="'referent.titre' | t">
        @for (r of referents(); track r.id) {
          <rv-carte-referent [nom]="r.nom" [role]="libelleRole(r.role)" [fonction]="r.fonction" [selectionne]="brouillon.referentId() === r.id" (choisir)="brouillon.referentId.set(r.id)" />
        }
      </div>
      @if (referents().length > 1) { <rv-conseil>{{ 'referent.conseil' | t }}</rv-conseil> }
      @if (!session.scanRecent()) { <button type="button" class="lien" (click)="changer()">{{ 'referent.changer' | t }}</button> }
    </div>
    <div class="pied"><rv-bouton [action]="continuer" [desactive]="!brouillon.referentId()">{{ 'commun.continuer' | t }}</rv-bouton></div>
  </div>`,
})
export class ReferentPage {
  private readonly nav = inject(NavService);
  private readonly persistant = inject(ReglagesPersistants);
  protected readonly session = inject(SessionEtudiantStore);
  protected readonly brouillon = inject(BrouillonStore);
  protected readonly entree = this.nav.classeEntree();
  protected readonly referents = computed(() => this.persistant.etablissement()?.referents ?? []);

  constructor() {
    if (!this.brouillon.referentId()) this.brouillon.referentId.set(this.referents()[0]?.id);
    this.nav.surRetour(() => this.nav.aller(this.session.scanRecent() ? ROUTES.scan : ROUTES.accueil, 'arriere'), inject(DestroyRef));
  }
  protected libelleRole(role: 'titulaire' | 'suppleant'): string { return t(`referent.${role}`); }
  protected changer(): void { this.session.scanRecent.set(false); this.nav.aller(ROUTES.scan); }
  protected readonly continuer = (): Promise<void> => { this.brouillon.etape.set('referent'); return this.nav.aller(ROUTES.recit); };
}
