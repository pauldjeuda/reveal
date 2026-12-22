import { Component } from '@angular/core';
import { DEMO } from '../coeur/demo';

@Component({
  selector: 'rv-demo',
  template: `@if (demo) { <p class="note demo"><strong>Démonstration.</strong>&ngsp;<ng-content>Le serveur est simulé dans ce téléphone. N’écrivez rien de réel.</ng-content></p> }`,
  styles: ':host { display: contents }',
})
export class Demo { protected readonly demo = DEMO; }
