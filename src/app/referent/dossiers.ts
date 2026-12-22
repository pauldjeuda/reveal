import { Component, inject, signal } from '@angular/core';
import { NavController } from '@ionic/angular/nav-controller';
import { RYTHME_MS, jour } from '../coeur/constantes';
import { type DossierRecu, Espace } from '../coeur/espace';
import { expliquer } from '../coeur/textes';
import { Ecran } from '../commun/ecran';

@Component({
  selector: 'rv-dossiers',
  imports: [Ecran],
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
          @if (charge()) { <p class="note calme">{{ clos() ? 'Aucun dossier clos.' : 'Aucun dossier à traiter. Les nouveaux messages apparaissent ici. Consultez Reveal chaque jour ouvré.' }}</p> }
          @else if (!erreur()) { <p class="doux" role="status">Chargement…</p> }
        }
      </div>
      @if (erreur()) { <p class="note alerte" role="alert">{{ erreur() }}</p> }
    </rv-ecran>
  `,
  styles: '.filtres { display: flex; gap: 8px }',
})
export default class Dossiers {
  private readonly nav = inject(NavController);
  protected readonly espace = inject(Espace);
  protected readonly clos = signal(false);
  protected readonly charge = signal(false);
  protected readonly erreur = signal('');
  private minuterie?: ReturnType<typeof setInterval>;

  /** Appelé par Ionic à chaque affichage de l'écran, retour compris. */
  ionViewWillEnter(): void {
    this.actualiser();
    this.minuterie = setInterval(() => { if (!document.hidden) this.actualiser(); }, RYTHME_MS);
  }
  ionViewWillLeave(): void { clearInterval(this.minuterie); }

  protected detail(d: DossierRecu): string {
    if (d.clos) return `Clos le ${jour(d.clos)}`;
    if (!d.lus) return `Reçu le ${jour(d.messages[0].le)}`;
    return d.nonLus ? `${d.nonLus} message${d.nonLus > 1 ? 's' : ''} à lire` : 'En attente de sa réponse';
  }

  protected async actualiser(): Promise<void> {
    try {
      await this.espace.actualiser();
      this.charge.set(true);
      this.erreur.set('');
    } catch (e) {
      this.erreur.set(expliquer(e, 'La liste n’a pas pu être chargée.'));
    }
  }

  protected async ouvrir(d: DossierRecu): Promise<void> {
    try {
      await this.espace.ouvrir(d.id);
      this.nav.navigateForward('/referent/dossier');
    } catch (e) {
      this.erreur.set(expliquer(e, 'Ce dossier n’a pas pu être ouvert.'));
    }
  }
}
