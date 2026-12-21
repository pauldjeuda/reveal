import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { RvBouton } from '../composants/rv-bouton';
import { RvFenetre } from '../composants/rv-fenetre';
import { EffacementService } from '../coeur/etat/effacement.service';
import { TextePipe } from '../coeur/utilitaires/textes';

/** F4 : « Effacer Reveal de ce téléphone ? ». Retour et appui à l'extérieur = « Garder ». */
@Component({
  selector: 'rv-fenetre-effacer',
  imports: [RvBouton, RvFenetre, TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <rv-fenetre [ouvert]="ouvert()" (fermer)="fermer.emit()">
    <span titre>{{ 'effacer.titre' | t }}</span>
    <p>{{ 'effacer.texte' | t }}</p>
    <p>{{ 'effacer.texte2' | t }}</p>
    <div actions>
      <rv-bouton variante="danger" [action]="effacer" libelleEnCours="Effacement…">{{ 'effacer.effacer' | t }}</rv-bouton>
      <rv-bouton variante="doux" (click)="fermer.emit()">{{ 'effacer.garder' | t }}</rv-bouton>
    </div>
  </rv-fenetre>
  @if (efface.enCours()) { <div class="blanc" aria-hidden="true"></div> }`,
  styles: `.blanc { position: absolute; inset: 0; z-index: 100; background: var(--r-surface); animation: vide 500ms ease-in forwards; } @keyframes vide { from { opacity: 0; } to { opacity: 1; } }`,
})
export class RvFenetreEffacer {
  protected readonly efface = inject(EffacementService);
  readonly ouvert = input(false);
  readonly fermer = output<void>();
  protected readonly effacer = async (): Promise<void> => {
    await this.efface.effacer();
    this.fermer.emit();
  };
}
