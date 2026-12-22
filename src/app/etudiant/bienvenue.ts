import { Component, inject } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { NavController } from '@ionic/angular/nav-controller';
import { Etudiant } from '../coeur/etudiant';
import { Icone } from '../commun/icone';
import { Ecran } from '../commun/ecran';

@Component({
  selector: 'rv-bienvenue',
  imports: [Ecran, Icone, IonButton],
  template: `
    <rv-ecran [retour]="false" action="">
      <img src="logo/logo-3d.svg" alt="" width="84" height="84">
      <h1>Ici, vous pouvez parler sans dire qui vous êtes.</h1>
      <div class="atout"><rv-icone nom="personne" /><p><strong>Pas de compte</strong><br><span class="doux">Ni nom, ni numéro, ni courriel.</span></p></div>
      <div class="atout"><rv-icone nom="cle" /><p><strong>Un code, rien qu’à vous</strong><br><span class="doux">Il ouvre votre conversation.</span></p></div>
      <div class="atout"><rv-icone nom="telephone" /><p><strong>Le moins de traces possible</strong><br><span class="doux">Vos messages ne restent pas sur ce téléphone.</span></p></div>
      <p class="note pousse">Aucun outil ne garantit un anonymat total.</p>
      <ion-button pied expand="block" (click)="nav.navigateRoot('/accueil')">Commencer</ion-button>
    </rv-ecran>
  `,
  styles: '.atout { display: flex; gap: 16px } .atout rv-icone { width: 52px; height: 52px; align-items: center; justify-content: center; border-radius: 16px; background: var(--calme); color: var(--titre) } img { margin-left: -8px }',
})
export default class Bienvenue {
  protected readonly nav = inject(NavController);
  constructor() { inject(Etudiant).charger(); }
}
