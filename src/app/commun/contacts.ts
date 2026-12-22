import { Component, inject } from '@angular/core';
import { Etudiant } from '../coeur/etudiant';
import { NUMEROS_CONFIRMES, URGENCES } from '../coeur/textes';

@Component({
  selector: 'rv-contacts',
  template: `
    @for (c of contacts; track c.nom) {
      <div class="ligne">
        <p><strong>{{ c.nom }}</strong><br><span class="doux">{{ c.numero }}{{ confirmes ? '' : ', à confirmer' }}</span></p>
        <a class="pastille" [class.inactif]="!confirmes" [attr.href]="confirmes ? 'tel:' + c.numero : null" [attr.aria-disabled]="!confirmes">Appeler</a>
      </div>
    }
    @if (etudiant.ecole(); as e) {
      <div class="ligne">
        <p><strong>Cellule d’écoute, {{ e.sigle }}</strong><br><span class="doux">{{ e.ecoute || 'Numéro non fourni par l’établissement' }}</span></p>
        @if (e.ecoute) { <a class="pastille" [href]="'tel:' + e.ecoute">Appeler</a> }
      </div>
    }
  `,
  styles: ':host { display: flex; flex-direction: column }',
})
export class Contacts {
  protected readonly etudiant = inject(Etudiant);
  protected readonly contacts = URGENCES;
  protected readonly confirmes = NUMEROS_CONFIRMES;
}
