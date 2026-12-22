import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { NavController } from '@ionic/angular/nav-controller';
import { RYTHME_MS, TEXTE_MAX, jour } from '../coeur/constantes';
import { Etudiant, type Piece } from '../coeur/etudiant';
import { PHRASES_ETUDIANT, expliquer, signaleDanger } from '../coeur/textes';
import { Confirmation } from '../commun/confirmer';
import { Contacts } from '../commun/contacts';
import { Ecran } from '../commun/ecran';
import { Phrases } from '../commun/phrases';
import { Pieces } from '../commun/pieces';

@Component({
  selector: 'rv-dossier',
  imports: [Ecran, Phrases, Pieces, Contacts, IonButton],
  template: `
    <rv-ecran [retour]="false">
      <h1>Mon dossier</h1>
      <span class="etiquette" role="status">{{ etudiant.etat() }}</span>
      @for (b of etudiant.dossier()?.bulles; track $index) {
        @if (b.sens === 'R') {
          @if (b.texte === null) { <p class="note alerte">Ce message n’a pas pu être vérifié. Il n’est pas affiché.</p> }
          @else { <p class="bulle">{{ b.texte }}</p> }
        } @else if (b.texte) { <p class="bulle moi">{{ b.texte }}</p> }
        @else { <p class="bulle moi date">Vous avez écrit le {{ jour(b.le) }}.<br>Ce message n’est plus affiché.</p> }
      }
      @if (etudiant.dossier()?.cle) {
        <div class="pousse"></div>
        <rv-phrases nom="Réponses proposées" [phrases]="phrases" [(texte)]="texte" />
        @if (danger()) { <rv-contacts /> }
        <textarea class="champ" aria-label="Votre message" placeholder="Votre message" [maxLength]="max" [value]="texte()" (input)="texte.set($any($event.target).value)"></textarea>
        @if (joindre()) { <rv-pieces [(pieces)]="pieces" /> }
        @else { <button class="lien" (click)="joindre.set(true)">Joindre un fichier</button> }
        @if (erreur()) { <p class="note alerte" role="alert">{{ erreur() }} Votre message est toujours là.</p> }
      } @else {
        <p class="note">Cette personne n’est plus joignable par Reveal. Vous pouvez lire ses réponses, mais plus lui écrire. Pour parler à quelqu’un d’autre, faites un nouveau signalement.</p>
      }
      <ng-container pied>
        @if (etudiant.dossier()?.cle) { <ion-button expand="block" [disabled]="!texte().trim() || envoi() || !!ajout()?.enCours()" (click)="envoyer()">{{ envoi() ? avancement() : 'Envoyer' }}</ion-button> }
        <button class="lien rouge" (click)="effacer()">Effacer de ce téléphone</button>
      </ng-container>
    </rv-ecran>
  `,
  styles: 'textarea.champ { flex: 0 0 110px }',
})
export default class Dossier {
  private readonly nav = inject(NavController);
  private readonly confirmation = inject(Confirmation);
  protected readonly etudiant = inject(Etudiant);
  protected readonly phrases = PHRASES_ETUDIANT;
  protected readonly max = TEXTE_MAX;
  protected readonly jour = jour;
  protected readonly ajout = viewChild(Pieces);
  protected readonly texte = signal('');
  protected readonly pieces = signal<Piece[]>([]);
  protected readonly joindre = signal(false);
  protected readonly envoi = signal(false);
  protected readonly erreur = signal('');
  protected readonly avancement = computed(() => { const p = this.etudiant.progres(); return p === null ? 'Envoi…' : `Envoi… ${p} %`; });
  protected readonly danger = computed(() => signaleDanger(this.texte()));

  private minuterie?: ReturnType<typeof setInterval>;

  /** La réponse apparaît seule pendant que l'écran est ouvert. */
  ionViewWillEnter(): void {
    this.minuterie = setInterval(() => { if (this.etudiant.dossier() && !this.envoi() && !document.hidden) this.etudiant.relire().catch(() => {}); }, RYTHME_MS);
  }
  ionViewWillLeave(): void { clearInterval(this.minuterie); }

  protected async envoyer(): Promise<void> {
    this.envoi.set(true);
    this.erreur.set('');
    try {
      await this.etudiant.repondre(this.texte().trim(), this.pieces());
      this.texte.set('');
      this.pieces.set([]);
      this.joindre.set(false);
    } catch (e) {
      this.erreur.set(expliquer(e, 'L’envoi n’a pas abouti.'));
    }
    this.envoi.set(false);
  }

  protected async effacer(): Promise<void> {
    const oui = await this.confirmation.demander(
      'Effacer Reveal de ce téléphone ?',
      'Avez-vous noté votre code ? Sans lui, vous ne pourrez plus lire les réponses. Le référent garde votre dossier. L’icône de l’application reste visible.',
      'Effacer', 'Garder', true);
    if (!oui) return;
    this.etudiant.effacer();
    this.nav.navigateRoot('/accueil');
  }
}
