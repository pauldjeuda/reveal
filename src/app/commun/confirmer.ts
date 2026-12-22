import { Injectable, inject } from '@angular/core';
import { AlertController } from '@ionic/angular/alert-controller';

@Injectable({ providedIn: 'root' })
export class Confirmation {
  private readonly alertes = inject(AlertController);

  async demander(header: string, message: string, oui: string, non: string, danger = false): Promise<boolean> {
    const alerte = await this.alertes.create({
      header, message,
      buttons: [{ text: non, role: 'non' }, { text: oui, role: 'oui', cssClass: danger ? 'danger' : 'principal' }],
    });
    await alerte.present();
    return (await alerte.onDidDismiss()).role === 'oui';
  }
}
