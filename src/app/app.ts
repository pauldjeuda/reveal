import { Component, inject, viewChild } from '@angular/core';
import { App as Capacitor } from '@capacitor/app';
import { IonApp } from '@ionic/angular/ion-app';
import { IonRouterOutlet } from '@ionic/angular/ion-router-outlet';
import { Platform } from '@ionic/angular/platform';

@Component({
  selector: 'rv-app',
  imports: [IonApp, IonRouterOutlet],
  template: '<ion-app><ion-router-outlet [swipeGesture]="false" /></ion-app>',
})
export class App {
  private readonly pages = viewChild.required(IonRouterOutlet);

  constructor() {
    // Bouton retour d'Android sur un écran racine : quitter, ce qui vide la mémoire.
    inject(Platform).backButton.subscribeWithPriority(-1, () => {
      if (!this.pages().canGoBack()) Capacitor.exitApp();
    });
  }
}
