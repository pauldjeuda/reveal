import { Component, inject, signal } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { NavController } from '@ionic/angular/nav-controller';
import { Administration } from '../coeur/administration';
import { type Campus, estOuvert } from '../coeur/annuaire';
import { jour } from '../coeur/constantes';
import { expliquer } from '../coeur/textes';
import { Ecran } from '../commun/ecran';

@Component({
  selector: 'rv-admin',
  imports: [Ecran, IonButton],
  template: `
    <rv-ecran [retour]="false" action="verrouiller">
      <h1>Établissements</h1>
      @if (erreur()) {
        <p class="note alerte" role="alert">{{ erreur() }}</p>
        <button class="lien" (click)="charger()">Réessayer</button>
      }
      @if (admin.liste(); as l) {
        @for (e of l.etablissements; track e.id) {
          <section>
            <div class="titre"><h2>{{ e.nom }}</h2><button class="lien" [attr.aria-label]="'Modifier ' + e.nom" (click)="nav.navigateForward(['/admin/etablissement', e.id])">Modifier</button></div>
            @for (c of e.campus; track c.id) {
              <button class="ligne" (click)="nav.navigateForward(['/admin/campus', c.id])">
                <span><strong>{{ c.nom }}</strong><br><span class="doux">{{ detail(c) }}</span></span>
                @if (ouvert(c)) { <span class="etiquette">Ouvert</span> } @else { <span class="etiquette neuf">À compléter</span> }
              </button>
            }
            <button class="lien" (click)="nav.navigateForward(['/admin/etablissement', e.id, 'campus'])">Ajouter un campus</button>
          </section>
        } @empty { <p class="note calme">Aucun établissement pour le moment.</p> }
        <p class="doux pousse">Liste valable jusqu’au {{ jour(l.expire) }}. Elle se renouvelle à chaque ouverture de cet espace.</p>
      } @else if (!erreur()) { <p class="doux" role="status">Chargement…</p> }
      <ion-button pied class="second" expand="block" [disabled]="!admin.liste()" (click)="nav.navigateForward('/admin/etablissement/nouveau')">Ajouter un établissement</ion-button>
    </rv-ecran>
  `,
  styles: 'section { display: flex; flex-direction: column } .titre { display: flex; justify-content: space-between; align-items: center; gap: 12px }',
})
export default class AccueilAdmin {
  protected readonly nav = inject(NavController);
  protected readonly admin = inject(Administration);
  protected readonly erreur = signal('');
  protected readonly ouvert = estOuvert;
  protected readonly jour = jour;

  ionViewWillEnter(): void { this.charger(); }

  protected async charger(): Promise<void> {
    try {
      await (this.admin.liste() ? this.admin.suivre() : this.admin.charger());
      this.erreur.set('');
    } catch (e) {
      this.erreur.set(expliquer(e, 'La liste n’a pas pu être chargée.'));
    }
  }

  protected detail(c: Campus): string {
    if (estOuvert(c)) return 'Les étudiants peuvent écrire à ses deux référents.';
    const attente = c.referents.filter((r) => this.admin.suivi().get(r.id)?.etat === 'a_confirmer').length;
    if (attente) return attente > 1 ? '2 référents à confirmer' : '1 référent à confirmer';
    return `${c.referents.filter((r) => r.cle).length} référent sur 2 confirmé`;
  }
}
