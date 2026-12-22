import { Component, inject, signal } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { NavController } from '@ionic/angular/nav-controller';
import { Ecran } from './ecran';

@Component({
  selector: 'rv-a-propos',
  imports: [Ecran, IonButton],
  template: `
    <rv-ecran action="">
      <h1>À propos de Reveal</h1>
      <p>Reveal transmet un signalement chiffré à un référent de votre établissement.</p>
      <ion-button class="second" expand="block" (click)="nav.navigateForward('/protection')">Ce que Reveal protège</ion-button>
      <ion-button class="second" expand="block" (click)="version.set(true)">Vérifier la version de l’application</ion-button>
      @if (version()) {
        <p class="note calme" role="status">Vous utilisez la <strong>version 1.0.0</strong>. Elle doit être identique à celle publiée à l’adresse officielle de téléchargement. Si elle est différente, n’écrivez rien et réinstallez Reveal.</p>
      }
      <p class="pousse doux centre">Vous êtes référent ?</p>
      <button class="lien" (click)="nav.navigateForward('/referent')">Ouvrir l’espace référent</button>
    </rv-ecran>
  `,
  styles: '.centre { text-align: center; margin-bottom: -18px }',
})
export default class APropos {
  protected readonly nav = inject(NavController);
  protected readonly version = signal(false);
}
