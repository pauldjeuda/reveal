import { Component, inject } from '@angular/core';
import { Etudiant } from '../coeur/etudiant';
import { URGENCES } from '../coeur/textes';

@Component({
  selector: 'rv-contacts',
  template: `
    @for (c of contacts; track c.nom) {
      <div class="ligne">
        <p><strong>{{ c.nom }}</strong><br><span class="doux">{{ c.numero }}</span></p>
        <a class="pastille" [href]="'tel:' + c.numero" [attr.aria-label]="'Appeler : ' + c.nom">Appeler</a>
      </div>
    }
    @if (etudiant.lieu(); as e) {
      @if (e.ecoute) {
        <div class="ligne">
          <p><strong>Cellule d’écoute, {{ e.sigle }}</strong><br><span class="doux">{{ e.ecoute }}</span></p>
          <a class="pastille" [href]="'tel:' + e.ecoute" [attr.aria-label]="'Appeler : cellule d’écoute, ' + e.sigle">Appeler</a>
        </div>
      }
    }
  `,
  styles: ':host { display: flex; flex-direction: column }',
})
export class Contacts {
  protected readonly etudiant = inject(Etudiant);
  protected readonly contacts = URGENCES;
}
