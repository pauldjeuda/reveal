import { Component, inject } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { NavController } from '@ionic/angular/nav-controller';
import { Ecran } from '../commun/ecran';

@Component({
  selector: 'rv-envoye',
  imports: [Ecran, IonButton],
  template: `
    <rv-ecran [retour]="false" [etape]="5">
      <img class="pousse" src="logo/logo-3d-envoye.svg" alt="" width="150" height="150">
      <h1>Votre message est parti.</h1>
      <p>Seule la personne que vous avez choisie peut le lire.</p>
      <span class="etiquette">Envoyé</span>
      <p class="note">Les référents consultent Reveal chaque jour ouvré. Revenez avec votre code pour lire la réponse : pour rester discret, Reveal n’envoie pas de notification.</p>
      <p class="doux">Par sécurité, votre message ne s’affichera plus, même avec votre code.</p>
      <div class="pousse"></div>
      <ion-button pied expand="block" (click)="nav.navigateRoot('/accueil')">Terminer</ion-button>
    </rv-ecran>
  `,
  styles: 'img { align-self: center }',
})
export default class Envoye { protected readonly nav = inject(NavController); }
