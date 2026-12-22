import { Component, computed, inject, signal } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { NavController } from '@ionic/angular/nav-controller';
import { simplifier } from '../coeur/constantes';
import { Etudiant } from '../coeur/etudiant';
import type { Ecole } from '../coeur/serveur';
import { Contacts } from '../commun/contacts';
import { Ecran } from '../commun/ecran';

@Component({
  selector: 'rv-etablissement',
  imports: [Ecran, Contacts, IonButton],
  template: `
    <rv-ecran [etape]="1">
      <h1>Où étudiez-vous ?</h1>
      <label>Nom ou sigle de l’établissement
        <input class="champ" type="search" autocomplete="off" spellcheck="false" [value]="recherche()" (input)="chercher($any($event.target).value)">
      </label>
      @switch (etudiant.echecAnnuaire()) {
        @case ('RESEAU') {
          <p class="note alerte" role="alert">Pas de réseau. Reveal ne peut pas vérifier la liste des établissements.</p>
          <button class="lien" (click)="etudiant.charger()">Réessayer</button>
        }
        @case ('ANNUAIRE_REFUSE') {
          <p class="note alerte" role="alert">La liste des établissements n’est pas authentique ou n’est plus à jour. Par sécurité, l’envoi est bloqué.</p>
          <rv-contacts />
        }
        @default {
          <div role="radiogroup" aria-label="Établissements trouvés" class="liste">
            @for (e of trouves(); track e.id) {
              <button class="choix" role="radio" [attr.aria-checked]="e.id === etudiant.ecole()?.id" (click)="choisir(e)">
                <strong>{{ e.nom }}</strong><br><span class="doux">{{ e.ville }}, {{ e.campus }}</span>
              </button>
            }
          </div>
          @if (recherche() && !trouves().length) { <p class="doux" role="status">Aucun établissement ne porte ce nom.</p> }
          <button class="lien" (click)="absent.set(true)">Je ne trouve pas mon établissement</button>
          @if (absent()) {
            <p class="note" role="status">Votre établissement n’est pas encore dans Reveal : aucun message ne peut lui être envoyé. Si vous avez besoin d’aide, appelez.</p>
            <rv-contacts />
          }
        }
      }
      <ng-container pied>
        @if (etudiant.ecole()) { <p class="note">Vérifiez la ville et le campus : votre message partira au référent de cet établissement.</p> }
        <ion-button expand="block" [disabled]="!etudiant.ecole()" (click)="nav.navigateForward('/signaler/referent')">Continuer</ion-button>
      </ng-container>
    </rv-ecran>
  `,
  styles: '.liste { display: flex; flex-direction: column; gap: 12px }',
})
export default class Etablissement {
  protected readonly nav = inject(NavController);
  protected readonly etudiant = inject(Etudiant);
  protected readonly recherche = signal('');
  protected readonly absent = signal(false);
  private readonly index = computed(() => (this.etudiant.ecoles() ?? []).map((e) => ({ e, cle: simplifier(`${e.nom} ${e.sigle} ${e.ville}`) })));
  protected readonly trouves = computed(() => {
    const t = simplifier(this.recherche().trim());
    return t ? this.index().filter(({ cle }) => cle.includes(t)).map(({ e }) => e) : [];
  });

  constructor() { if (!this.etudiant.ecoles()) this.etudiant.charger(); }

  protected chercher(t: string): void {
    this.recherche.set(t);
    this.etudiant.ecole.set(null);
  }
  protected choisir(e: Ecole): void {
    this.etudiant.ecole.set(e);
    this.etudiant.referent.set(null);
  }
}
