import { Component, computed, inject } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { NavController } from '@ionic/angular/nav-controller';
import { TEXTE_MAX, TEXTE_MIN } from '../coeur/constantes';
import { Etudiant } from '../coeur/etudiant';
import { DANGER, PHRASES_RECIT, signaleDanger } from '../coeur/textes';
import { Contacts } from '../commun/contacts';
import { Ecran } from '../commun/ecran';
import { Phrases } from '../commun/phrases';

@Component({
  selector: 'rv-recit',
  imports: [Ecran, Phrases, Contacts, IonButton],
  template: `
    <rv-ecran [etape]="3">
      <h1>Que s’est-il passé ?</h1>
      <p class="doux">Touchez une phrase pour l’ajouter, ou écrivez.</p>
      <div class="themes">
        @for (t of themes; track t.theme) { <rv-phrases [nom]="t.theme" [phrases]="t.phrases" [(texte)]="etudiant.texte" /> }
      </div>
      <textarea class="champ" aria-label="Votre récit" [maxLength]="max" [value]="etudiant.texte()" (input)="etudiant.texte.set($any($event.target).value)"></textarea>
      <p class="compteur">{{ etudiant.texte().length }} / 5 000</p>
      <rv-phrases nom="La sécurité" [phrases]="danger" [(texte)]="etudiant.texte" />
      @if (enDanger()) {
        <p class="note alerte" role="status">Vous pouvez appeler maintenant, puis revenir ici : votre texte reste à l’écran.</p>
        <rv-contacts />
      }
      <p class="note">Un nom ou un détail peut vous faire reconnaître.</p>
      <ion-button pied expand="block" [disabled]="etudiant.texte().trim().length < min" (click)="nav.navigateForward('/signaler/pieces')">Continuer</ion-button>
    </rv-ecran>
  `,
  styles: '.themes { display: flex; flex-direction: column; gap: 8px }',
})
export default class Recit {
  protected readonly nav = inject(NavController);
  protected readonly etudiant = inject(Etudiant);
  protected readonly themes = PHRASES_RECIT;
  protected readonly danger = [DANGER];
  protected readonly min = TEXTE_MIN;
  protected readonly max = TEXTE_MAX;
  protected readonly enDanger = computed(() => signaleDanger(this.etudiant.texte()));
}
