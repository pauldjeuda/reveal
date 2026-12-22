import { Component } from '@angular/core';
import { Contacts } from './contacts';
import { Ecran } from './ecran';

@Component({
  selector: 'rv-urgence',
  imports: [Ecran, Contacts],
  template: `
    <rv-ecran action="">
      <h1>Besoin d’aide maintenant ?</h1>
      <p>Si vous êtes en danger, appelez. Reveal n’est pas surveillé en continu.</p>
      <rv-contacts />
      <p class="note">Le 117 et le 113 ne marchent pas dans toutes les villes. Si l’un ne répond pas, essayez l’autre.</p>
      <p class="note calme">Un appel laisse une trace dans le journal d’appels de votre téléphone.</p>
    </rv-ecran>
  `,
})
export default class Urgence {}
