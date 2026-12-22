import { Component, inject } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { NavController } from '@ionic/angular/nav-controller';
import { Demo } from '../commun/demo';
import { Ecran } from '../commun/ecran';

@Component({
  selector: 'rv-accueil',
  imports: [Ecran, Demo, IonButton],
  template: `
    <rv-ecran [retour]="false">
      <img class="pousse" src="logo/logo-3d.svg" alt="" width="132" height="132">
      <h1 class="grand">Révélez les faits, pas votre nom.</h1>
      <p class="doux">Écrivez à un référent de votre établissement. Lui seul pourra vous lire.</p>
      <div class="pousse"></div>
      <rv-demo />
      <ng-container pied>
        <ion-button expand="block" (click)="nav.navigateForward('/signaler/etablissement')">Faire un signalement</ion-button>
        <ion-button class="second" expand="block" (click)="nav.navigateForward('/reprendre')">Reprendre avec mon code</ion-button>
        <div class="liens">
          <button class="lien" (click)="nav.navigateForward('/protection')">Ce que Reveal protège</button>
          <button class="lien" (click)="nav.navigateForward('/a-propos')">À propos</button>
        </div>
      </ng-container>
    </rv-ecran>
  `,
  styles: 'img { margin-left: -12px } .liens { display: flex; justify-content: space-between }',
})
export default class Accueil { protected readonly nav = inject(NavController); }
