import { Component, inject } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { NavController } from '@ionic/angular/nav-controller';
import { Etudiant } from '../coeur/etudiant';
import { Ecran } from '../commun/ecran';
import { Pieces } from '../commun/pieces';

@Component({
  selector: 'rv-joindre',
  imports: [Ecran, Pieces, IonButton],
  template: `
    <rv-ecran [etape]="3">
      <h1>Joindre un fichier</h1>
      <p class="doux">Facultatif. Trois fichiers au plus.</p>
      <rv-pieces #ajout [(pieces)]="etudiant.pieces" />
      <p class="note">Une voix ou un visage peut vous faire reconnaître.</p>
      <ion-button pied expand="block" [disabled]="!!ajout.enCours()" (click)="continuer()">{{ etudiant.pieces().length ? 'Continuer' : 'Continuer sans fichier' }}</ion-button>
    </rv-ecran>
  `,
})
export default class Joindre {
  private readonly nav = inject(NavController);
  protected readonly etudiant = inject(Etudiant);

  protected continuer(): void {
    this.etudiant.nouveauCode();
    this.nav.navigateForward('/signaler/code');
  }
}
