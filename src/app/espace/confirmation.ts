import { Component, inject, signal } from '@angular/core';
import { NavController } from '@ionic/angular/nav-controller';
import encodeQR from 'qr';
import { Crypto } from '../coeur/crypto';
import { Session } from '../coeur/session';
import { expliquer } from '../coeur/textes';
import { Ecran } from '../commun/ecran';

@Component({
  selector: 'rv-confirmation',
  imports: [Ecran],
  template: `
    <rv-ecran [retour]="false" action="verrouiller">
      <h1>Dernière étape : l’administrateur vous confirme</h1>
      <p class="doux">Montrez-lui ce code. Il le scanne depuis son espace.</p>
      @if (trace(); as t) { <svg [attr.viewBox]="t.vue" role="img" aria-label="Code à scanner par l’administrateur"><path [attr.d]="t.d" /></svg> }
      @if (dictee()) {
        <p>Dictez ces chiffres à l’administrateur :</p>
        <p class="note calme mono">{{ chiffres() }}</p>
      } @else { <button class="lien" (click)="dictee.set(true)">Le scan ne marche pas ?</button> }
      @if (erreur()) { <p class="note alerte" role="alert">{{ erreur() }}</p> }
      @else { <p class="note calme attente" role="status">En attente de l’administrateur. Cet écran avancera tout seul.</p> }
    </rv-ecran>
  `,
  styles: 'svg { width: min(68vw, 280px); align-self: center; background: #fff; border-radius: 16px; shape-rendering: crispEdges } .mono { word-spacing: .3em } .attente { margin-top: auto }',
})
export default class ConfirmationAttendue {
  private readonly nav = inject(NavController);
  private readonly session = inject(Session);
  protected readonly trace = signal<{ vue: string; d: string } | null>(null);
  protected readonly chiffres = signal('');
  protected readonly dictee = signal(false);
  protected readonly erreur = signal('');
  private minuterie?: ReturnType<typeof setInterval>;

  constructor() {
    const crypto = inject(Crypto);
    const { id, cles } = this.session.ouverte()!;
    crypto.appel('empreinte', cles.boite.publicKey).then((c) => this.chiffres.set(c));
    crypto.appel('texteQr', id, cles.boite.publicKey).then((t) => {
      const points = encodeQR(t, 'raw', { ecc: 'medium', border: 4 });
      this.trace.set({
        vue: `0 0 ${points.length} ${points.length}`,
        d: points.flatMap((l, y) => l.map((noir, x) => (noir ? `M${x} ${y}h1v1h-1z` : ''))).join(''),
      });
    });
  }

  ionViewWillEnter(): void {
    this.verifier();
    this.minuterie = setInterval(() => this.verifier(), 4000);
  }
  ionViewWillLeave(): void { clearInterval(this.minuterie); }

  private async verifier(): Promise<void> {
    if (!this.session.ouverte() || document.hidden) return;
    try {
      if (!(await this.session.confirme())) { this.erreur.set(''); return; }
      clearInterval(this.minuterie);
      this.session.noterActivite();
      this.nav.navigateRoot('/referent/dossiers');
    } catch (e) {
      this.erreur.set(expliquer(e, 'La vérification n’a pas abouti. Nouvel essai dans quelques secondes.', { CLE_DIFFERENTE: 'Par sécurité, cet espace est bloqué. Voyez l’administrateur en personne.' }));
    }
  }
}
