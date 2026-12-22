import { Component, type OnDestroy, inject, signal } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { NavController } from '@ionic/angular/nav-controller';
import { duree, jour, poids } from '../coeur/constantes';
import { Espace } from '../coeur/espace';
import type { PieceJointe } from '../coeur/protocole';
import { Confirmation } from '../commun/confirmer';
import { Ecran } from '../commun/ecran';
import { Icone } from '../commun/icone';

const NOMS = { photo: 'Photo', son: 'Son', video: 'Vidéo' };

@Component({
  selector: 'rv-lire',
  imports: [Ecran, Icone, IonButton],
  template: `
    <rv-ecran action="verrouiller">
      @if (espace.dossier(); as d) {
        <h1>Dossier {{ d.id.slice(0, 4).toUpperCase() }}</h1>
        @if (d.danger) { <span class="etiquette alerte">Danger signalé</span> }
        @for (m of d.messages; track $index) {
          <p class="doux jour" [class.moi]="m.sens === 'R'">{{ jour(m.le) }}</p>
          @if (d.contenus[$index]; as c) {
            <p class="bulle" [class.moi]="m.sens === 'R'">{{ c.texte }}</p>
            @for (p of c.pieces; track p.id) {
              @if (ouverts()[p.id]; as adresse) {
                @switch (p.type) {
                  @case ('photo') { <img class="apercu" [src]="adresse" alt="Photo jointe au signalement"> }
                  @case ('son') { <audio controls [src]="adresse"></audio> }
                  @case ('video') { <video class="apercu" controls playsinline [src]="adresse"></video> }
                }
              } @else {
                <button class="ligne" (click)="ouvrir(p)"><rv-icone [nom]="p.type" /><span class="nom">{{ noms[p.type] }}, {{ p.duree ? duree(p.duree) : poids(p.taille) }}</span><span class="pastille">{{ p.type === 'son' ? 'Écouter' : 'Ouvrir' }}</span></button>
              }
            }
          } @else { <p class="note alerte">Ce message a été modifié en route. Il n’est pas affiché.</p> }
        }
        <p class="note pousse">Un signalement est une alerte, pas une preuve.</p>
      }
      <ng-container pied>
        <ion-button expand="block" (click)="nav.navigateForward('/referent/repondre')">Répondre</ion-button>
        @if (!espace.dossier()?.clos) { <button class="lien" (click)="clore()">Clôturer le dossier</button> }
      </ng-container>
    </rv-ecran>
  `,
  styles: '.jour { font-size: .9375rem; margin-bottom: -12px } .jour.moi { align-self: flex-end } .nom { flex: 1 }',
})
export default class Lire implements OnDestroy {
  protected readonly nav = inject(NavController);
  private readonly confirmation = inject(Confirmation);
  protected readonly espace = inject(Espace);
  protected readonly ouverts = signal<Record<string, string>>({});
  protected readonly noms = NOMS;
  protected readonly jour = jour;
  protected readonly duree = duree;
  protected readonly poids = poids;

  protected async ouvrir(p: PieceJointe): Promise<void> {
    const adresse = await this.espace.fichier(p);
    this.ouverts.update((o) => ({ ...o, [p.id]: adresse }));
  }

  protected async clore(): Promise<void> {
    const oui = await this.confirmation.demander(
      'Clôturer ce dossier ?',
      'La personne pourra le rouvrir en vous écrivant. Sans nouveau message, il sera supprimé dans 90 jours.',
      'Clôturer', 'Laisser ouvert');
    if (!oui) return;
    await this.espace.clore();
    this.nav.pop();
  }

  ngOnDestroy(): void { Object.values(this.ouverts()).forEach((a) => URL.revokeObjectURL(a)); }
}
