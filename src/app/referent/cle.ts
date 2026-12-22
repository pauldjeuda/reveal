import { Component, inject, signal } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { NavController } from '@ionic/angular/nav-controller';
import { encode } from 'uqr';
import { Crypto } from '../coeur/crypto';
import { Espace } from '../coeur/espace';
import { Etudiant } from '../coeur/etudiant';
import { Demo } from '../commun/demo';
import { Ecran } from '../commun/ecran';

@Component({
  selector: 'rv-cle',
  imports: [Ecran, Demo, IonButton],
  template: `
    <rv-ecran [retour]="false" action="verrouiller">
      <h1>Faire vérifier votre clé</h1>
      <p class="doux">Montrez ce code à la caméra de l’ordinateur de l’administrateur. L’ordinateur compare votre clé avec celle reçue par le serveur.</p>
      @if (qr(); as q) {
        <svg [attr.viewBox]="'0 0 ' + q.size + ' ' + q.size" role="img" aria-label="QR code de votre clé publique"><path [attr.d]="q.trace" /></svg>
      }
      @if (dictee()) {
        <p><strong>La caméra ne marche pas ?</strong> Dictez ces 30 chiffres. L’ordinateur dira si un groupe est faux.</p>
        <p class="note calme mono">{{ chiffres() }}</p>
      } @else { <button class="lien" (click)="dictee.set(true)">Dicter des chiffres à la place</button> }
      <p class="note">Si l’ordinateur annonce une différence, arrêtez tout : la clé a été remplacée en route.</p>
      <rv-demo>Le serveur simulé joue l’administrateur et accepte votre clé.</rv-demo>
      <ion-button pied expand="block" (click)="confirmer()">L’administrateur a confirmé</ion-button>
    </rv-ecran>
  `,
  styles: 'svg { width: min(68vw, 280px); align-self: center; background: #fff; border-radius: 16px; shape-rendering: crispEdges } .mono { word-spacing: .3em }',
})
export default class Cle {
  private readonly nav = inject(NavController);
  private readonly espace = inject(Espace);
  private readonly etudiant = inject(Etudiant);
  protected readonly qr = signal<{ size: number; trace: string } | null>(null);
  protected readonly chiffres = signal('');
  protected readonly dictee = signal(false);

  constructor() {
    const crypto = inject(Crypto);
    const { id, cles } = this.espace.session()!;
    crypto.appel('empreinte', cles.publicKey).then((c) => this.chiffres.set(c));
    crypto.appel('texteQr', id, cles.publicKey).then((t) => {
      const { size, data } = encode(t, { ecc: 'M', border: 4 });
      this.qr.set({ size, trace: data.flatMap((l, y) => l.map((noir, x) => (noir ? `M${x} ${y}h1v1h-1z` : ''))).join('') });
    });
  }

  protected async confirmer(): Promise<void> {
    if (!(await this.espace.verifierCle())) return;
    this.etudiant.charger();
    this.nav.navigateRoot('/referent/dossiers');
  }
}
