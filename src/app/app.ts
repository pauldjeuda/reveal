import { ChangeDetectionStrategy, Component } from '@angular/core';
import { IonApp } from '@ionic/angular';
import { RouterOutlet } from '@angular/router';
import { RvToast } from './composants/rv-toast';

@Component({
  selector: 'app-root',
  imports: [IonApp, RouterOutlet, RvToast],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ion-app><router-outlet /></ion-app><rv-toast />`,
  styles: `:host { display: block; height: 100%; } ion-app { position: absolute; inset: 0; contain: none; }`,
})
export class App {}
