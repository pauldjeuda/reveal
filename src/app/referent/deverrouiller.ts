import { Component, inject, signal } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { NavController } from '@ionic/angular/nav-controller';
import { Espace } from '../coeur/espace';
import { Echec } from '../coeur/serveur';
import { Demo } from '../commun/demo';
import { Ecran } from '../commun/ecran';
import { nettoyer } from '../commun/phrase-secrete';

const MESSAGES: Record<string, string> = {
  RESEAU: 'Pas de réseau. Réessayez quand la connexion revient.',
  DESACTIVE: 'Cet espace a été désactivé par l’administrateur.',
  REFERENT_INCONNU: 'Cet espace n’est plus reconnu par le serveur. Voyez l’administrateur.',
};

@Component({
  selector: 'rv-deverrouiller',
  imports: [Ecran, Demo, IonButton],
  template: `
    <rv-ecran [retour]="false" action="">
      <img class="pousse" src="logo/logo-3d.svg" alt="" width="84" height="84">
      <h1>Espace référent</h1>
      @if (espace.active()) {
        <label>Phrase secrète
          <input class="champ" type="password" autocomplete="off" [value]="phrase()" (input)="phrase.set($any($event.target).value)" (keyup.enter)="ouvrir()">
        </label>
        @if (erreur()) { <p class="note alerte" role="alert">{{ erreur() }}</p> }
        <ion-button expand="block" [disabled]="!phrase() || attente()" (click)="ouvrir()">{{ attente() ? 'Ouverture…' : 'Déverrouiller' }}</ion-button>
        <p class="doux">L’espace se verrouille après 2 minutes sans activité.</p>
      } @else {
        <p class="doux">Cet espace n’est pas encore activé sur ce téléphone. L’administrateur vous remet un code d’activation en main propre.</p>
        <ion-button expand="block" (click)="nav.navigateForward('/referent/activer')">Activer mon espace</ion-button>
      }
      <div class="pousse"></div>
      <rv-demo />
      <div pied class="liens">
        <button class="lien" (click)="nav.navigateRoot('/accueil')">Quitter l’espace</button>
        <button class="lien" (click)="nav.navigateForward('/referent/restaurer')">Restaurer mes dossiers</button>
      </div>
    </rv-ecran>
  `,
  styles: 'img { margin-left: -8px } .liens { display: flex; justify-content: space-between; gap: 12px }',
})
export default class Deverrouiller {
  protected readonly nav = inject(NavController);
  protected readonly espace = inject(Espace);
  protected readonly phrase = signal('');
  protected readonly erreur = signal('');
  protected readonly attente = signal(false);

  protected async ouvrir(): Promise<void> {
    this.attente.set(true);
    this.erreur.set('');
    try {
      const verifie = await this.espace.deverrouiller(nettoyer(this.phrase()));
      this.nav.navigateRoot(verifie ? '/referent/dossiers' : '/referent/cle');
    } catch (e) {
      this.erreur.set(e instanceof Echec ? MESSAGES[e.code] : 'Phrase incorrecte.');
    }
    this.phrase.set('');
    this.attente.set(false);
  }
}
