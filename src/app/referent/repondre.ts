import { Component, inject, signal } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { NavController } from '@ionic/angular/nav-controller';
import { TEXTE_MAX } from '../coeur/constantes';
import { Espace } from '../coeur/espace';
import { PHRASES_REFERENT, expliquer } from '../coeur/textes';
import { Ecran } from '../commun/ecran';
import { Phrases } from '../commun/phrases';

@Component({
  selector: 'rv-repondre',
  imports: [Ecran, Phrases, IonButton],
  template: `
    <rv-ecran action="verrouiller">
      <h1>Votre réponse</h1>
      <rv-phrases class="colonne" nom="Phrases proposées" [phrases]="phrases" [(texte)]="espace.texte" />
      <textarea class="champ" aria-label="Votre réponse" [maxLength]="max" [value]="espace.texte()" (input)="espace.texte.set($any($event.target).value)"></textarea>
      <p class="note">Ne répétez pas les faits : toute personne qui trouverait le code de l’étudiant pourrait lire votre réponse.</p>
      @if (erreur()) { <p class="note alerte" role="alert">{{ erreur() }} Votre réponse est toujours là.</p> }
      <ion-button pied expand="block" [disabled]="!espace.texte().trim() || envoi()" (click)="envoyer()">{{ envoi() ? 'Envoi…' : 'Envoyer' }}</ion-button>
    </rv-ecran>
  `,
  styles: `
    .colonne { flex-wrap: wrap; overflow: visible }
    .colonne ::ng-deep .phrase { min-height: 40px; padding: 8px 14px; font-size: .9375rem; line-height: 1.3; white-space: normal; text-align: left; max-width: 100% }
  `,
})
export default class Repondre {
  private readonly nav = inject(NavController);
  protected readonly espace = inject(Espace);
  protected readonly phrases = PHRASES_REFERENT;
  protected readonly max = TEXTE_MAX;
  protected readonly envoi = signal(false);
  protected readonly erreur = signal('');

  protected async envoyer(): Promise<void> {
    this.envoi.set(true);
    this.erreur.set('');
    try {
      await this.espace.repondre();
      this.nav.pop();
    } catch (e) {
      this.erreur.set(expliquer(e, 'L’envoi n’a pas abouti.'));
    }
    this.envoi.set(false);
  }
}
