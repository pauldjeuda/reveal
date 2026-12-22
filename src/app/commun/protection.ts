import { Component } from '@angular/core';
import { Ecran } from './ecran';

@Component({
  selector: 'rv-protection',
  imports: [Ecran],
  template: `
    <rv-ecran>
      <h1>Ce que Reveal protège</h1>
      <h2>Protégé</h2>
      <ul>
        <li>Votre signalement et vos fichiers : seul le référent choisi peut les ouvrir.</li>
        <li>Votre nom : Reveal ne le demande jamais.</li>
        <li>Votre téléphone : vos messages n’y sont pas enregistrés.</li>
      </ul>
      <h2>Pas protégé</h2>
      <ul>
        <li>Les réponses du référent : toute personne qui trouve votre code peut les lire et écrire à votre place.</li>
        <li>Ce que vous racontez : un nom, une voix, un visage ou un détail peut vous faire reconnaître.</li>
        <li>Votre passage : Reveal connaît la personne choisie, le jour et la taille de votre envoi, jamais le contenu.</li>
        <li>Un téléphone surveillé : si quelqu’un y a installé un logiciel espion, utilisez un autre téléphone.</li>
        <li>L’icône de Reveal : elle reste visible, ainsi que l’historique de téléchargement.</li>
      </ul>
      <p class="note">Aucun outil ne garantit un anonymat total.</p>
    </rv-ecran>
  `,
  styles: 'ul { list-style: none; display: flex; flex-direction: column; gap: 10px } li { padding: 14px 16px; border-radius: 16px; background: var(--surface); border: 1px solid var(--bord) }',
})
export default class Protection {}
