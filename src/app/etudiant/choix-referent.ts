import { Component, inject } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { NavController } from '@ionic/angular/nav-controller';
import { Etudiant } from '../coeur/etudiant';
import { Ecran } from '../commun/ecran';

@Component({
  selector: 'rv-choix-referent',
  imports: [Ecran, IonButton],
  template: `
    <rv-ecran [etape]="2">
      <h1>À qui voulez-vous écrire ?</h1>
      <p class="doux">{{ etudiant.lieu()?.campus }}. Une seule personne recevra votre message.</p>
      <div role="radiogroup" aria-label="Référents" class="liste">
        @for (r of etudiant.lieu()?.referents; track r.id) {
          <button class="choix" role="radio" [attr.aria-checked]="r === etudiant.referent()" (click)="etudiant.referent.set(r)">
            <strong>{{ r.nom }}</strong><br><span class="doux">Référent {{ r.role }}{{ r.fonction && ', ' + r.fonction }}</span>
          </button>
        }
      </div>
      <p class="note">Choisissez la personne en qui vous avez confiance. L’autre ne saura pas que votre dossier existe.</p>
      <ion-button pied expand="block" [disabled]="!etudiant.referent()" (click)="nav.navigateForward('/signaler/recit')">Continuer</ion-button>
    </rv-ecran>
  `,
  styles: '.liste { display: flex; flex-direction: column; gap: 12px }',
})
export default class ChoixReferent {
  protected readonly nav = inject(NavController);
  protected readonly etudiant = inject(Etudiant);
}
