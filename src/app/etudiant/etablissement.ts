import { Component, computed, inject, signal } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { NavController } from '@ionic/angular/nav-controller';
import { simplifier } from '../coeur/constantes';
import { Etudiant, type Lieu } from '../coeur/etudiant';
import { expliquer } from '../coeur/textes';
import { Contacts } from '../commun/contacts';
import { Ecran } from '../commun/ecran';

const AFFICHES = 20;

@Component({
  selector: 'rv-etablissement',
  imports: [Ecran, Contacts, IonButton],
  template: `
    <rv-ecran [etape]="1">
      <h1>Où étudiez-vous ?</h1>
      <label>Votre établissement ou votre campus
        <input class="champ" type="search" placeholder="Rechercher" autocomplete="off" spellcheck="false" [value]="recherche()" (input)="chercher($any($event.target).value)">
      </label>
      @if (etudiant.echecListe()) {
        <p class="note alerte" role="alert">{{ erreur() }}</p>
        <button class="lien" (click)="etudiant.charger()">Réessayer</button>
        <rv-contacts />
      } @else if (!etudiant.charge()) {
        <p class="doux" role="status">Chargement…</p>
      } @else {
        <div role="radiogroup" aria-label="Campus trouvés" class="liste">
          @for (l of trouves(); track l.id) {
            <button class="choix" role="radio" [attr.aria-checked]="l.id === etudiant.lieu()?.id" (click)="choisir(l)">
              <strong>{{ l.campus }}</strong><br><span class="doux">{{ l.nom }}, {{ l.ville }}</span>
            </button>
          }
        </div>
        @if (!trouves().length) { <p class="doux" role="status">{{ recherche() ? 'Aucun campus ne correspond.' : 'Aucun campus n’est encore ouvert dans Reveal.' }}</p> }
        <button class="lien" (click)="absent.set(true)">Je ne trouve pas mon campus</button>
        @if (absent()) {
          <p class="note" role="status">Votre campus n’est pas encore dans Reveal : aucun message ne peut lui être envoyé. Si vous avez besoin d’aide, appelez.</p>
          <rv-contacts />
        }
      }
      <ng-container pied>
        @if (etudiant.lieu(); as l) { <p class="note">Votre message partira à un référent de {{ l.sigle }}, {{ l.campus }}. Vérifiez que c’est bien le vôtre.</p> }
        <ion-button expand="block" [disabled]="!etudiant.lieu()" (click)="nav.navigateForward('/signaler/referent')">Continuer</ion-button>
      </ng-container>
    </rv-ecran>
  `,
  styles: '.liste { display: flex; flex-direction: column; gap: 12px }',
})
export default class ChoixCampus {
  protected readonly nav = inject(NavController);
  protected readonly etudiant = inject(Etudiant);
  protected readonly recherche = signal('');
  protected readonly absent = signal(false);
  protected readonly erreur = computed(() => expliquer(this.etudiant.echecListe(), 'La liste des établissements n’a pas pu être chargée.', { AUCUN_ANNUAIRE: 'Aucun établissement n’est encore ouvert dans Reveal.' }));
  private readonly index = computed(() => this.etudiant.lieux().map((l) => ({ l, cle: simplifier(`${l.nom} ${l.sigle} ${l.campus} ${l.ville}`) })));
  protected readonly trouves = computed(() => {
    const mots = simplifier(this.recherche()).split(/\s+/);
    return this.index().filter(({ cle }) => mots.every((m) => cle.includes(m))).slice(0, AFFICHES).map(({ l }) => l);
  });

  /** La liste est rechargée à chaque signalement : un référent remplacé n'est jamais proposé. */
  constructor() { this.etudiant.charger(); }

  protected chercher(t: string): void {
    this.recherche.set(t);
    this.etudiant.lieu.set(null);
  }
  protected choisir(l: Lieu): void {
    this.etudiant.lieu.set(l);
    this.etudiant.referent.set(null);
  }
}
