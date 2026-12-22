import { Component, computed, inject, signal } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { NavController } from '@ionic/angular/nav-controller';
import { Espace } from '../coeur/espace';
import { Ecran } from '../commun/ecran';
import { SaisieCode } from '../commun/saisie-code';

@Component({
  selector: 'rv-secours',
  imports: [Ecran, SaisieCode, IonButton],
  template: `
    <rv-ecran [retour]="false" action="verrouiller">
      <h1>Votre code de secours</h1>
      <p class="doux">Il restaure vos dossiers si vous perdez ce téléphone. Rangez-le sous clé, hors de portée de vos collègues. Il ne sera plus affiché.</p>
      <ol class="note calme" aria-label="Code de secours">
        @for (g of groupes(); track $index) { <li class="mono">{{ g }}</li> }
      </ol>
      <p><strong>Recopiez le groupe n° {{ choisi + 1 }}</strong></p>
      <rv-saisie-code [nom]="'Groupe ' + (choisi + 1)" [taille]="4" [(valeur)]="saisie" />
      @if (saisie().length === 4 && !exact()) { <p class="note alerte" role="alert">Ce n’est pas le groupe n° {{ choisi + 1 }}.</p> }
      <ion-button pied expand="block" [disabled]="!exact()" (click)="continuer()">Continuer</ion-button>
    </rv-ecran>
  `,
  styles: 'ol { list-style-position: inside; margin: 0; display: grid; grid-template-columns: 1fr 1fr } li { text-align: left; padding-left: 14px } li::marker { font: 400 .9rem var(--police); color: var(--doux) }',
})
export default class Secours {
  private readonly nav = inject(NavController);
  private readonly espace = inject(Espace);
  protected readonly groupes = computed(() => this.espace.secours().match(/.{4}/g) ?? []);
  protected readonly choisi = Math.floor(Math.random() * 7);
  protected readonly saisie = signal('');
  protected readonly exact = computed(() => this.saisie() === this.groupes()[this.choisi]);

  protected continuer(): void {
    this.espace.secours.set('');
    this.nav.navigateRoot('/referent/cle');
  }
}
