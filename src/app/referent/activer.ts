import { Component, inject, signal } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { NavController } from '@ionic/angular/nav-controller';
import { normaliser } from '../coeur/constantes';
import { CODE_ACTIVATION_DEMO } from '../coeur/demo';
import { Espace } from '../coeur/espace';
import { Echec } from '../coeur/serveur';
import { Demo } from '../commun/demo';
import { Ecran } from '../commun/ecran';
import { PhraseSecrete } from '../commun/phrase-secrete';

@Component({
  selector: 'rv-activer',
  imports: [Ecran, PhraseSecrete, Demo, IonButton],
  template: `
    <rv-ecran action="">
      <h1>Activer votre espace</h1>
      <p class="doux">L’administrateur vous a remis un code valable 24 heures, une seule fois.</p>
      <rv-demo>Tapez le code {{ demo }} pour devenir le référent titulaire de l’Université Exemple A.</rv-demo>
      <label>Code d’activation
        <input class="champ" autocomplete="off" autocapitalize="characters" maxlength="6" [value]="code()" (input)="code.set($any($event.target).value)">
      </label>
      <rv-phrase-secrete [(phrase)]="phrase" />
      @if (erreur()) { <p class="note alerte" role="alert">{{ erreur() }}</p> }
      <ion-button pied expand="block" [disabled]="!code() || !phrase() || attente()" (click)="activer()">{{ attente() ? 'Création de vos clés…' : 'Activer' }}</ion-button>
    </rv-ecran>
  `,
})
export default class Activer {
  private readonly nav = inject(NavController);
  private readonly espace = inject(Espace);
  protected readonly demo = CODE_ACTIVATION_DEMO;
  protected readonly code = signal('');
  protected readonly phrase = signal('');
  protected readonly erreur = signal('');
  protected readonly attente = signal(false);

  protected async activer(): Promise<void> {
    this.attente.set(true);
    try {
      await this.espace.activer(normaliser(this.code()), this.phrase());
      this.nav.navigateRoot('/referent/secours');
    } catch (e) {
      this.erreur.set(e instanceof Echec && e.code === 'RESEAU'
        ? 'Pas de réseau. Réessayez quand la connexion revient.'
        : 'Ce code est faux, expiré ou déjà utilisé. L’administrateur peut en créer un nouveau.');
    }
    this.attente.set(false);
  }
}
