import { Component, inject } from '@angular/core';
import { NavController } from '@ionic/angular/nav-controller';
import { Ecran } from './ecran';
import { Icone } from './icone';

@Component({
  selector: 'rv-a-propos',
  imports: [Ecran, Icone],
  template: `
    <rv-ecran action="">
      <h1>À propos de Reveal</h1>
      <p>Reveal transmet votre message à un référent de votre établissement. Il est le seul à pouvoir le lire, et il ne sait pas qui vous êtes.</p>
      <div>
        <button class="ligne" (click)="nav.navigateForward('/protection')"><span>Ce que Reveal protège</span><rv-icone nom="suite" /></button>
        <button class="ligne" (click)="nav.navigateForward('/urgence')"><span>Numéros d’urgence</span><rv-icone nom="suite" /></button>
        <button class="ligne" (click)="nav.navigateForward('/espace')"><span>Espace professionnel<br><span class="doux">Référents et administrateur</span></span><rv-icone nom="suite" /></button>
      </div>
      <p class="pousse doux centre">Reveal, version 1.1.0</p>
    </rv-ecran>
  `,
  styles: '.centre { text-align: center } rv-icone { color: var(--doux) }',
})
export default class APropos { protected readonly nav = inject(NavController); }
