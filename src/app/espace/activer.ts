import { Component, inject, signal } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { NavController } from '@ionic/angular/nav-controller';
import { Session } from '../coeur/session';
import { expliquer } from '../coeur/textes';
import { Ecran } from '../commun/ecran';
import { PhraseSecrete } from '../commun/phrase-secrete';
import { SaisieCode } from '../commun/saisie-code';

@Component({
  selector: 'rv-activer',
  imports: [Ecran, PhraseSecrete, SaisieCode, IonButton],
  template: `
    <rv-ecran action="">
      <h1>Activer votre espace</h1>
      <p><strong>Code remis par l’administrateur</strong></p>
      <rv-saisie-code nom="Code d’activation" [valeur]="code()" (valeurChange)="code.set($event); erreur.set('')" />
      @if (erreur()) { <p class="note alerte" role="alert">{{ erreur() }}</p> }
      <rv-phrase-secrete [(phrase)]="phrase" />
      <ion-button pied expand="block" [disabled]="code().length < 6 || !phrase() || attente()" (click)="activer()">{{ attente() ? 'Activation…' : 'Activer' }}</ion-button>
    </rv-ecran>
  `,
})
export default class Activer {
  private readonly nav = inject(NavController);
  private readonly session = inject(Session);
  protected readonly code = signal('');
  protected readonly phrase = signal('');
  protected readonly erreur = signal('');
  protected readonly attente = signal(false);

  protected async activer(): Promise<void> {
    this.attente.set(true);
    try {
      await this.session.activer(this.code(), this.phrase());
      this.nav.navigateRoot('/espace/secours');
    } catch (e) {
      this.erreur.set(expliquer(e, 'L’activation n’a pas abouti. Réessayez.', { ACTIVATION: 'Ce code est faux, expiré ou déjà utilisé. Demandez-en un nouveau à l’administrateur.' }));
    }
    this.attente.set(false);
  }
}
