import { Component, computed, inject, signal } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { NavController } from '@ionic/angular/nav-controller';
import { normaliser } from '../coeur/constantes';
import { SECOURS_DEMO } from '../coeur/demo';
import { Espace } from '../coeur/espace';
import { Echec } from '../coeur/serveur';
import { Demo } from '../commun/demo';
import { Ecran } from '../commun/ecran';
import { PhraseSecrete } from '../commun/phrase-secrete';

const MESSAGES: Record<string, string> = {
  RESEAU: 'Pas de réseau. Réessayez quand la connexion revient.',
  DESACTIVE: 'Cet espace a été désactivé par l’administrateur.',
  REFERENT_INCONNU: 'Aucun référent ne correspond à ce code de secours.',
};

@Component({
  selector: 'rv-restaurer',
  imports: [Ecran, PhraseSecrete, Demo, IonButton],
  template: `
    <rv-ecran action="">
      <h1>Restaurer mes dossiers</h1>
      <p class="doux">Tapez les 28 caractères de votre code de secours, puis choisissez une nouvelle phrase.</p>
      <label>Code de secours
        <textarea class="champ mono" rows="2" autocomplete="off" autocapitalize="characters" spellcheck="false" [value]="affiche()" (input)="saisir($event)"></textarea>
      </label>
      <p class="compteur">{{ code().length }} / 28</p>
      <rv-demo>Devenez la titulaire de l’Université Exemple B : <button class="lien" (click)="code.set(demo)">utiliser le code d’exemple</button></rv-demo>
      <rv-phrase-secrete [(phrase)]="phrase" />
      @if (erreur()) { <p class="note alerte" role="alert">{{ erreur() }}</p> }
      <ion-button pied expand="block" [disabled]="code().length < 28 || !phrase() || attente()" (click)="restaurer()">{{ attente() ? 'Restauration…' : 'Restaurer' }}</ion-button>
    </rv-ecran>
  `,
  styles: 'textarea.champ { flex: none; font-size: 1.25rem } .lien { min-height: 0 }',
})
export default class Restaurer {
  private readonly nav = inject(NavController);
  private readonly espace = inject(Espace);
  protected readonly demo = SECOURS_DEMO;
  protected readonly code = signal('');
  protected readonly affiche = computed(() => this.code().match(/.{1,4}/g)?.join(' ') ?? '');
  protected readonly phrase = signal('');
  protected readonly erreur = signal('');
  protected readonly attente = signal(false);

  protected saisir(e: Event): void {
    const champ = e.target as HTMLTextAreaElement;
    this.code.set(normaliser(champ.value).slice(0, 28));
    champ.value = this.affiche();
  }

  protected async restaurer(): Promise<void> {
    this.attente.set(true);
    try {
      await this.espace.restaurer(this.code(), this.phrase());
      this.nav.navigateRoot('/referent/dossiers');
    } catch (e) {
      this.erreur.set(e instanceof Echec ? MESSAGES[e.code] : 'Code mal recopié. Comparez-le avec votre papier.');
    }
    this.attente.set(false);
  }
}
