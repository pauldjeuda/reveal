import { Component, computed, inject, signal } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { NavController } from '@ionic/angular/nav-controller';
import { Session } from '../coeur/session';
import { Ecran } from '../commun/ecran';
import { SaisieCode } from '../commun/saisie-code';

@Component({
  selector: 'rv-secours',
  imports: [Ecran, SaisieCode, IonButton],
  template: `
    <rv-ecran [retour]="false" action="verrouiller">
      <h1>Notez votre code de secours</h1>
      <p class="doux">Il rouvre vos dossiers si vous perdez ce téléphone ou oubliez votre phrase. Écrivez-le sur papier et rangez-le sous clé. Il ne sera plus affiché.</p>
      <ol class="note calme" aria-label="Code de secours">
        @for (g of groupes(); track $index) { <li class="mono">{{ g }}</li> }
      </ol>
      <p><strong>Recopiez le groupe n° {{ choisi + 1 }}</strong></p>
      <rv-saisie-code [nom]="'Groupe ' + (choisi + 1)" [taille]="4" [(valeur)]="saisie" />
      @if (saisie().length === 4 && !exact()) { <p class="note alerte" role="alert">Ce n’est pas le groupe n° {{ choisi + 1 }}.</p> }
      <ion-button pied expand="block" [disabled]="!exact()" (click)="continuer()">C’est noté</ion-button>
    </rv-ecran>
  `,
  styles: 'ol { list-style-position: inside; margin: 0; display: grid; grid-template-columns: 1fr 1fr } li { text-align: left; padding-left: 14px } li::marker { font: 400 .9rem var(--police); color: var(--doux) }',
})
export default class Secours {
  private readonly nav = inject(NavController);
  private readonly session = inject(Session);
  protected readonly groupes = computed(() => this.session.secours().match(/.{4}/g) ?? []);
  protected readonly choisi = Math.floor(Math.random() * 7);
  protected readonly saisie = signal('');
  protected readonly exact = computed(() => this.saisie() === this.groupes()[this.choisi]);

  protected continuer(): void {
    this.session.secoursNote();
    this.nav.navigateRoot('/espace/confirmation');
  }
}
