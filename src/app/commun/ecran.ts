import { Component, inject, input } from '@angular/core';
import { IonContent } from '@ionic/angular/ion-content';
import { IonFooter } from '@ionic/angular/ion-footer';
import { IonHeader } from '@ionic/angular/ion-header';
import { NavController } from '@ionic/angular/nav-controller';
import { Session } from '../coeur/session';
import { Icone } from './icone';

/** Cadre de tous les écrans : barre du haut, contenu qui défile, boutons en bas. */
@Component({
  selector: 'rv-ecran',
  imports: [IonHeader, IonContent, IonFooter, Icone],
  template: `
    <ion-header class="ion-no-border">
      <div class="barre">
        @if (retour()) {
          <button class="rond" aria-label="Retour" (click)="nav.pop()"><rv-icone nom="retour" /></button>
        }
        @if (etape(); as e) {
          <div class="etapes" role="img" [attr.aria-label]="'Étape ' + e + ' sur 5'">
            @for (i of [1, 2, 3, 4, 5]; track i) { <i [class.fait]="i <= e"></i> }
          </div>
        }
        @switch (action()) {
          @case ('urgence') { <button class="pastille alerte" (click)="nav.navigateForward('/urgence')">Urgence</button> }
          @case ('verrouiller') { <button class="pastille" (click)="session.fermer()">Verrouiller</button> }
        }
      </div>
    </ion-header>
    <ion-content><main class="corps"><ng-content /></main></ion-content>
    <ion-footer class="ion-no-border"><div class="pied"><ng-content select="[pied]" /></div></ion-footer>
  `,
  styles: ':host { display: contents }',
})
export class Ecran {
  protected readonly nav = inject(NavController);
  protected readonly session = inject(Session);
  readonly retour = input(true);
  readonly etape = input(0);
  readonly action = input<'urgence' | 'verrouiller' | ''>('urgence');
}
