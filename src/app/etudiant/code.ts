import { Component, computed, inject, signal } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { NavController } from '@ionic/angular/nav-controller';
import { Etudiant } from '../coeur/etudiant';
import { Echec } from '../coeur/serveur';
import { Ecran } from '../commun/ecran';
import { SaisieCode } from '../commun/saisie-code';

@Component({
  selector: 'rv-code',
  imports: [Ecran, SaisieCode, IonButton],
  template: `
    <rv-ecran [etape]="4">
      <h1>Notez ce code</h1>
      <p class="doux">C’est le seul moyen de lire la réponse. Personne ne pourra vous le redonner.</p>
      <div class="code" role="img" [attr.aria-label]="'Votre code : ' + etudiant.code().split('').join(' ')">
        @for (c of etudiant.code(); track $index) { <span>{{ c }}</span> }
      </div>
      <p><strong>Recopiez-le pour continuer</strong></p>
      <rv-saisie-code nom="Recopiez votre code" [(valeur)]="saisie" />
      @if (saisie().length === 6 && !exact()) { <p class="note alerte" role="alert">Ce n’est pas le même code. Comparez avec celui du dessus.</p> }
      <p class="note">Toute personne qui trouve ce code peut lire les réponses.</p>
      @if (erreur()) { <p class="note alerte" role="alert">{{ erreur() }}</p> }
      <ion-button pied expand="block" [disabled]="!exact() || envoi()" (click)="envoyer()">{{ envoi() ? 'Chiffrement et envoi…' : erreur() ? 'Réessayer' : 'Envoyer le signalement' }}</ion-button>
    </rv-ecran>
  `,
})
export default class Code {
  private readonly nav = inject(NavController);
  protected readonly etudiant = inject(Etudiant);
  protected readonly saisie = signal('');
  protected readonly exact = computed(() => this.saisie() === this.etudiant.code());
  protected readonly envoi = signal(false);
  protected readonly erreur = signal('');

  protected async envoyer(): Promise<void> {
    this.envoi.set(true);
    this.erreur.set('');
    try {
      await this.etudiant.envoyer();
      this.nav.navigateRoot('/signaler/envoye');
    } catch (e) {
      if (e instanceof Echec && e.code === 'CODE_PRIS') {
        this.etudiant.nouveauCode();
        this.saisie.set('');
        this.erreur.set('Ce code est déjà utilisé. Notez le nouveau code affiché en haut.');
      } else {
        this.erreur.set('L’envoi n’a pas abouti. Votre texte est toujours là tant que Reveal reste ouvert.');
      }
    }
    this.envoi.set(false);
  }
}
