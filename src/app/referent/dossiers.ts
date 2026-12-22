import { Component, inject, signal } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { NavController } from '@ionic/angular/nav-controller';
import { jour } from '../coeur/constantes';
import { type DossierRecu, Espace } from '../coeur/espace';
import { Ecran } from '../commun/ecran';

@Component({
  selector: 'rv-dossiers',
  imports: [Ecran, IonButton],
  template: `
    <rv-ecran [retour]="false" action="verrouiller">
      <h1>Dossiers</h1>
      <div class="filtres">
        <button class="phrase" [attr.aria-pressed]="!clos()" (click)="clos.set(false)">À traiter</button>
        <button class="phrase" [attr.aria-pressed]="clos()" (click)="clos.set(true)">Clos</button>
      </div>
      <div>
        @for (d of clos() ? espace.clos() : espace.aTraiter(); track d.id) {
          <button class="ligne" (click)="ouvrir(d)">
            <span><strong>Dossier {{ d.id.slice(0, 4).toUpperCase() }}</strong><br><span class="doux">{{ detail(d) }}</span></span>
            @if (d.danger) { <span class="etiquette alerte">Danger signalé</span> }
            @else if (d.clos) { <span class="etiquette">Clos</span> }
            @else if (!d.lus) { <span class="etiquette neuf">Nouveau</span> }
            @else { <span class="etiquette">En cours</span> }
          </button>
        } @empty {
          @if (!attente()) { <p class="note calme">{{ clos() ? 'Aucun dossier clos.' : 'Aucun dossier à traiter. Revenez le prochain jour ouvré : Reveal n’envoie pas de notification.' }}</p> }
        }
      </div>
      @if (erreur()) { <p class="note alerte" role="alert">Pas de réseau. La liste n’est pas à jour.</p> }
      <ion-button pied class="second" expand="block" [disabled]="attente()" (click)="actualiser()">{{ attente() ? 'Vérification…' : 'Actualiser' }}</ion-button>
    </rv-ecran>
  `,
  styles: '.filtres { display: flex; gap: 8px }',
})
export default class Dossiers {
  private readonly nav = inject(NavController);
  protected readonly espace = inject(Espace);
  protected readonly clos = signal(false);
  protected readonly attente = signal(false);
  protected readonly erreur = signal(false);

  /** Appelé par Ionic à chaque affichage de l'écran, retour compris. */
  ionViewWillEnter(): void { this.actualiser(); }

  protected detail(d: DossierRecu): string {
    if (d.clos) return `Clos le ${jour(d.clos)}`;
    if (!d.lus) return `Reçu le ${jour(d.messages[0].le)}`;
    return d.nonLus ? `${d.nonLus} message${d.nonLus > 1 ? 's' : ''} à lire` : 'En attente de sa réponse';
  }

  protected async actualiser(): Promise<void> {
    this.attente.set(true);
    try {
      await this.espace.actualiser();
      this.erreur.set(false);
    } catch {
      this.erreur.set(true);
    }
    this.attente.set(false);
  }

  protected async ouvrir(d: DossierRecu): Promise<void> {
    await this.espace.ouvrir(d);
    this.nav.navigateForward('/referent/dossier');
  }
}
