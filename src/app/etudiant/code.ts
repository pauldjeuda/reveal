import { Component, computed, inject, signal } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { NavController } from '@ionic/angular/nav-controller';
import { Etudiant } from '../coeur/etudiant';
import { Echec } from '../coeur/serveur';
import { expliquer } from '../coeur/textes';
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
      <ion-button pied expand="block" [disabled]="!exact() || envoi()" (click)="envoyer()">{{ envoi() ? avancement() : erreur() ? 'Réessayer' : 'Envoyer' }}</ion-button>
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
  protected readonly avancement = computed(() => { const p = this.etudiant.progres(); return p === null ? 'Envoi…' : `Envoi… ${p} %`; });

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
        this.erreur.set(`${expliquer(e, 'L’envoi n’a pas abouti.', { DESACTIVE: 'Cette personne n’est plus joignable. Revenez en arrière et choisissez l’autre référent.' })} Votre texte est conservé tant que Reveal reste ouvert.`);
      }
    }
    this.envoi.set(false);
  }
}
