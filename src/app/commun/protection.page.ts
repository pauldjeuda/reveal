import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { ROUTES } from '../config/routes';
import { RvBandeauDemo } from '../composants/rv-bandeau-demo';
import { RvBouton } from '../composants/rv-bouton';
import { RvConseil } from '../composants/rv-conseil';
import { RvEntete } from '../composants/rv-entete';
import { NavService } from '../coeur/utilitaires/nav.service';
import { TextePipe } from '../coeur/utilitaires/textes';

/** E11 : contenu statique, défilable. « J'ai compris » et retour mènent à l'écran précédent. */
@Component({
  selector: 'rv-protection',
  imports: [RvBandeauDemo, RvBouton, RvConseil, RvEntete, TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <div class="ecran" [class]="entree">
    <rv-entete />
    <div class="corps">
      <h1 class="t-ecran">{{ 'protege.titre' | t }}</h1>
      <rv-bandeau-demo />
      <section>
        <h2 class="oui">{{ 'protege.oui' | t }}</h2>
        <ul>@for (k of ['o1','o2','o3']; track k) { <li class="oui-l"><span class="puce" aria-hidden="true">✓</span>{{ 'protege.' + k | t }}</li> }</ul>
      </section>
      <section>
        <h2 class="non">{{ 'protege.non' | t }}</h2>
        <ul>@for (k of ['n1','n2','n3','n4']; track k) { <li class="non-l"><span class="puce" aria-hidden="true">!</span>{{ 'protege.' + k | t }}</li> }</ul>
      </section>
      <rv-conseil>{{ 'protege.conseil' | t }}</rv-conseil>
    </div>
    <div class="pied"><rv-bouton [action]="fermer">{{ 'protege.compris' | t }}</rv-bouton></div>
  </div>`,
  styles: `
  h2 { font-size: 1.25rem; font-weight: 700; margin-bottom: 8px; } .oui { color: var(--r-titre); } .non { color: var(--r-alerte-texte); }
  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
  li { display: flex; gap: 12px; align-items: flex-start; }
  .puce { width: 28px; height: 28px; flex-shrink: 0; border-radius: 14px; display: flex; align-items: center; justify-content: center; font-weight: 700; }
  .oui-l .puce { background: var(--r-doux); color: var(--r-titre); } .non-l .puce { background: var(--r-alerte-fond); color: var(--r-alerte-texte); }
  `,
})
export class ProtectionPage {
  private readonly nav = inject(NavService);
  protected readonly entree = this.nav.classeEntree();
  constructor() { this.nav.surRetour(() => this.nav.retourCommun(ROUTES.accueil), inject(DestroyRef)); }
  protected readonly fermer = (): Promise<void> => this.nav.retourCommun(ROUTES.accueil);
}
