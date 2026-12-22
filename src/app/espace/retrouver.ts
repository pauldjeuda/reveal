import { Component, computed, inject, signal } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { NavController } from '@ionic/angular/nav-controller';
import { normaliser } from '../coeur/constantes';
import { Session } from '../coeur/session';
import { expliquer } from '../coeur/textes';
import { Ecran } from '../commun/ecran';
import { PhraseSecrete } from '../commun/phrase-secrete';

@Component({
  selector: 'rv-retrouver',
  imports: [Ecran, PhraseSecrete, IonButton],
  template: `
    <rv-ecran action="">
      <h1>Ouvrir avec mon code de secours</h1>
      <label>Code de secours, 28 caractères
        <textarea class="champ mono" rows="2" autocomplete="off" autocapitalize="characters" spellcheck="false" [value]="affiche()" (input)="saisir($event)"></textarea>
      </label>
      <p class="compteur">{{ code().length }} / 28</p>
      @if (erreur()) { <p class="note alerte" role="alert">{{ erreur() }}</p> }
      <p class="doux">Choisissez une nouvelle phrase secrète pour ce téléphone.</p>
      <rv-phrase-secrete [(phrase)]="phrase" />
      <ion-button pied expand="block" [disabled]="code().length < 28 || !phrase() || attente()" (click)="retrouver()">{{ attente() ? 'Ouverture…' : 'Ouvrir mon espace' }}</ion-button>
    </rv-ecran>
  `,
  styles: 'textarea.champ { flex: none; font-size: 1.25rem }',
})
export default class Retrouver {
  private readonly nav = inject(NavController);
  private readonly session = inject(Session);
  protected readonly code = signal('');
  protected readonly affiche = computed(() => this.code().match(/.{1,4}/g)?.join(' ') ?? '');
  protected readonly phrase = signal('');
  protected readonly erreur = signal('');
  protected readonly attente = signal(false);

  protected saisir(e: Event): void {
    const champ = e.target as HTMLTextAreaElement;
    this.code.set(normaliser(champ.value).slice(0, 28));
    champ.value = this.affiche();
    this.erreur.set('');
  }

  protected async retrouver(): Promise<void> {
    this.attente.set(true);
    try {
      this.nav.navigateRoot(await this.session.retrouver(this.code(), this.phrase()));
    } catch (e) {
      this.erreur.set(expliquer(e, 'Code mal recopié. Comparez-le avec votre papier.', {
        DESACTIVE: 'Cet espace a été fermé par l’administrateur.',
        ESPACE_INCONNU: 'Aucun espace ne correspond à ce code.',
        CLE_DIFFERENTE: 'Par sécurité, cet espace est bloqué. Voyez l’administrateur en personne.',
      }));
    }
    this.attente.set(false);
  }
}
