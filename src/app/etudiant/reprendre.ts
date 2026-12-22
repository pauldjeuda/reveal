import { Component, inject, signal } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { NavController } from '@ionic/angular/nav-controller';
import { Etudiant } from '../coeur/etudiant';
import { Echec } from '../coeur/serveur';
import { Ecran } from '../commun/ecran';
import { SaisieCode } from '../commun/saisie-code';

const MESSAGES: Record<string, string> = {
  CODE_INCONNU: 'Code incorrect ou dossier supprimé.',
  TROP_ESSAIS: 'Trop de codes faux. Réessayez dans une heure.',
  RESEAU: 'Pas de réseau. Réessayez quand la connexion revient.',
};

@Component({
  selector: 'rv-reprendre',
  imports: [Ecran, SaisieCode, IonButton],
  template: `
    <rv-ecran>
      <h1>Entrez votre code</h1>
      <p class="doux">Les 6 caractères notés lors de votre signalement.</p>
      <rv-saisie-code nom="Votre code" [valeur]="code()" (valeurChange)="code.set($event); erreur.set('')" />
      @if (erreur()) { <p class="note alerte" role="alert">{{ erreur() }}</p> }
      @if (perdu()) { <p class="note" role="status">Personne ne peut vous redonner ce code, pas même Reveal. Le référent a toujours votre signalement. Pour échanger avec lui, faites un nouveau signalement.</p> }
      <ng-container pied>
        <ion-button expand="block" [disabled]="code().length < 6 || attente()" (click)="ouvrir()">{{ attente() ? 'Ouverture…' : 'Ouvrir mon dossier' }}</ion-button>
        <button class="lien" (click)="perdu.set(true)">Je n’ai plus mon code</button>
      </ng-container>
    </rv-ecran>
  `,
})
export default class Reprendre {
  private readonly nav = inject(NavController);
  private readonly etudiant = inject(Etudiant);
  protected readonly code = signal('');
  protected readonly erreur = signal('');
  protected readonly perdu = signal(false);
  protected readonly attente = signal(false);

  protected async ouvrir(): Promise<void> {
    this.attente.set(true);
    try {
      await this.etudiant.ouvrir(this.code());
      this.nav.navigateRoot('/dossier');
    } catch (e) {
      this.erreur.set(MESSAGES[e instanceof Echec ? e.code : 'CODE_INCONNU']);
    }
    this.attente.set(false);
  }
}
