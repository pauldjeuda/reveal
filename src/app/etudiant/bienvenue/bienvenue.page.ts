import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ROUTES } from '../../config/routes';
import { RvBouton } from '../../composants/rv-bouton';
import { RvConseil } from '../../composants/rv-conseil';
import { RvIcone } from '../../composants/rv-icone';
import { RvLogo } from '../../composants/rv-logo';
import { ReglagesPersistants } from '../../coeur/etat/reglages-persistants';
import { NavService } from '../../coeur/utilitaires/nav.service';
import { TextePipe } from '../../coeur/utilitaires/textes';

/** E1 : trois promesses honnêtes. Aucun anonymat total n'est promis. */
@Component({
  selector: 'rv-bienvenue',
  imports: [RvBouton, RvConseil, RvIcone, RvLogo, TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <div class="ecran" [class]="entree">
    <div class="corps">
      <rv-logo [taille]="72" />
      <h1 class="t-ecran titre">{{ 'bienvenue.titre' | t }}</h1>
      <ul class="promesses">
        @for (p of promesses; track p.cle) {
          <li><span class="ico"><rv-icone [nom]="p.icone" [taille]="26" /></span>
            <div><h2>{{ 'bienvenue.' + p.cle + 't' | t }}</h2><p class="texte-doux">{{ 'bienvenue.' + p.cle | t }}</p></div></li>
        }
      </ul>
    </div>
    <div class="pied">
      <rv-conseil>{{ 'bienvenue.avertissement' | t }}<br /><button type="button" class="lien voir" (click)="voir()">{{ 'bienvenue.voir' | t }}</button></rv-conseil>
      <rv-bouton [action]="commencer">{{ 'bienvenue.commencer' | t }}</rv-bouton>
    </div>
  </div>`,
  styles: `
  .promesses { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 20px; }
  li { display: flex; gap: 16px; align-items: flex-start; }
  .ico { width: 48px; height: 48px; flex-shrink: 0; border-radius: 16px; background: var(--r-doux); color: var(--r-titre); display: flex; align-items: center; justify-content: center; }
  .titre { font-size: 2rem; }
  h2 { font-size: 1.1875rem; font-weight: 700; line-height: 1.25; }
  .voir { color: var(--r-conseil-texte); font-weight: 700; min-height: 40px; }
  `,
})
export class BienvenuePage {
  private readonly nav = inject(NavService);
  private readonly persistant = inject(ReglagesPersistants);
  protected readonly entree = this.nav.classeEntree();
  protected readonly promesses = [
    { cle: 'p1', icone: 'personne' as const }, { cle: 'p2', icone: 'cle' as const }, { cle: 'p3', icone: 'mobile' as const },
  ];
  protected voir(): void { this.nav.versCommun(ROUTES.protection); }
  /** Enregistre « accueil vu » ; le retour n'y revient plus. */
  protected readonly commencer = async (): Promise<void> => {
    await this.persistant.marquerAccueilVu();
    await this.nav.aller(ROUTES.accueil);
  };
}
