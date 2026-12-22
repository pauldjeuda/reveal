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
      <p>Il a été chiffré sur votre téléphone. Seul le référent choisi peut le lire.</p>
      <span class="etiquette">Envoyé</span>
      <p class="note">Le référent consulte Reveal les jours ouvrés. Reveal n’envoie pas de notification : revenez avec votre code.</p>
      <p class="doux">Vous ne pourrez pas relire votre signalement ici. C’est voulu : une personne qui trouverait votre code ne le pourra pas non plus.</p>
      <div class="pousse"></div>
      <ion-button pied expand="block" (click)="nav.navigateRoot('/accueil')">Terminer</ion-button>
    </rv-ecran>
  `,
  styles: 'img { align-self: center }',
})
export default class Envoye { protected readonly nav = inject(NavController); }
