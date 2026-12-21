import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Message } from '../coeur/modeles/message';
import { PieceJointe } from '../coeur/modeles/piece-jointe';
import { heure } from '../coeur/utilitaires/duree';
import { TextePipe } from '../coeur/utilitaires/textes';
import { RvAlerte } from './rv-alerte';
import { RvLecteurSon } from './rv-lecteur-son';
import { RvPiece } from './rv-piece';

/** Message : envoyé, reçu, en cours d'envoi, échoué ou altéré (encart rouge, jamais d'affichage partiel). */
@Component({
  selector: 'rv-bulle',
  imports: [RvAlerte, RvLecteurSon, RvPiece, TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  @if (message().etat === 'altere') {
    <rv-alerte type="erreur">{{ 'conversation.altere' | t }}</rv-alerte>
  } @else {
    <div class="rangee" [class.moi]="envoye()">
      <div class="bulle" [class.moi]="envoye()" [class.enattente]="message().etat === 'envoi'">
        @if (message().texte) { <p class="texte">{{ message().texte }}</p> }
        @for (p of message().pieces; track p.id) {
          <div class="piece">
            @if (p.type === 'son') { <rv-lecteur-son [piece]="p" /> }
            @else { <rv-piece [piece]="p" [retirable]="false" (ouvrir)="ouvrirPiece.emit(p)" /> }
          </div>
        }
      </div>
      @if (message().etat === 'envoi') { <span class="meta">{{ 'conversation.envoiEnCours' | t }}</span> }
      @else if (message().etat === 'echec') {
        <button type="button" class="meta echec pressable" (click)="reessayer.emit()">{{ 'conversation.nonEnvoye' | t }} <u>{{ 'conversation.reessayerLien' | t }}</u></button>
      } @else { <span class="meta heure">{{ heure() }}</span> }
    </div>
  }`,
  styles: `
  :host { display: block; animation: arrive var(--r-duree-courte) ease-out; }
  @keyframes arrive { from { opacity: 0; transform: translateY(8px); } }
  .rangee { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; }
  .rangee.moi { align-items: flex-end; }
  .bulle { max-width: 86%; padding: 16px 20px; border-radius: 22px 22px 22px 6px; background: var(--r-surface); color: var(--r-texte); display: flex; flex-direction: column; gap: 10px; border: 1px solid var(--r-bord); }
  .bulle.moi { background: var(--r-primaire); color: var(--r-sur-primaire); border-color: transparent; border-radius: 22px 22px 6px 22px; }
  .bulle.enattente { opacity: .7; }
  .texte { white-space: pre-wrap; overflow-wrap: anywhere; }
  .piece { min-width: 220px; background: var(--r-surface); color: var(--r-texte); border-radius: 16px; padding: 4px 10px 4px 4px; }
  .piece rv-piece { margin: -4px -10px -4px -4px; }
  .meta { font-size: .875rem; color: var(--r-texte-doux); padding: 0 6px; }
  .echec { background: none; border: 0; color: var(--r-alerte-texte); font-weight: 700; min-height: 44px; cursor: pointer; font-size: .9375rem; }
  `,
})
export class RvBulle {
  readonly message = input.required<Message>();
  /** Du côté de qui l'on regarde : les messages « moi » sont à droite. */
  readonly pointDeVue = input<'etudiant' | 'referent'>('etudiant');
  readonly ouvrirPiece = output<PieceJointe>();
  readonly reessayer = output<void>();
  protected readonly envoye = computed(() => this.message().sens === this.pointDeVue());
  protected heure(): string { return heure(this.message().le); }
}
