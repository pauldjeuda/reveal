import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { ROUTES } from '../../config/routes';
import { RvLogo } from '../../composants/rv-logo';
import { ReglagesPersistants } from '../../coeur/etat/reglages-persistants';
import { NavService } from '../../coeur/utilitaires/nav.service';
import { TextePipe } from '../../coeur/utilitaires/textes';

/** E0 : logo flottant, puis passage automatique après 1,2 s (ou au toucher). Ne se rejoue pas au retour de l'arrière-plan. */
@Component({
  selector: 'rv-ouverture',
  imports: [RvLogo, TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <div class="ecran centre" (click)="passer()" role="presentation">
    <rv-logo [taille]="176" animation="ouverture-flottante" />
    <h1 class="nom">{{ 'ouverture.nom' | t }}</h1>
    <p class="texte-doux">{{ 'ouverture.titre' | t }}</p>
  </div>`,
  styles: `.nom { font-size: 3rem; line-height: 1.1; font-weight: 700; color: var(--r-titre); margin-top: 28px; } .ecran { gap: 8px; }`,
})
export class OuverturePage {
  private readonly nav = inject(NavService);
  private readonly persistant = inject(ReglagesPersistants);
  private fait = false;
  constructor() {
    const t = setTimeout(() => this.passer(), 1200);
    inject(DestroyRef).onDestroy(() => clearTimeout(t));
  }
  protected passer(): void {
    if (this.fait) return;
    this.fait = true;
    // Premier lancement : Bienvenue. Sinon l'accueil, qui devient « accès gardé » si besoin.
    this.nav.aller(this.persistant.accueilVu() ? ROUTES.accueil : ROUTES.bienvenue);
  }
}
