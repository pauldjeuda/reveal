import { Component, type OnDestroy, inject, signal } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { NavController } from '@ionic/angular/nav-controller';
import { RYTHME_MS, duree, jour, poids } from '../coeur/constantes';
import { Espace } from '../coeur/espace';
import type { PieceJointe } from '../coeur/protocole';
import { expliquer } from '../coeur/textes';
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
                <button class="ligne" [disabled]="!!enCours()" (click)="ouvrir(p)"><rv-icone [nom]="p.type" /><span class="nom">{{ noms[p.type] }}, {{ p.duree ? duree(p.duree) : poids(p.taille) }}</span><span class="pastille">{{ enCours() === p.id ? 'Chargement…' : p.type === 'son' ? 'Écouter' : 'Ouvrir' }}</span></button>
              }
            }
          } @else { <p class="note alerte">Ce message n’a pas pu être vérifié. Il n’est pas affiché.</p> }
        }
        @if (erreur()) { <p class="note alerte" role="alert">{{ erreur() }}</p> }
        <p class="note pousse">Un signalement est une alerte, pas une preuve.</p>
      }
      <ng-container pied>
        <ion-button expand="block" (click)="nav.navigateForward('/referent/repondre')">Répondre</ion-button>
        @if (espace.dossier()?.clos) { <button class="lien" (click)="rouvrir()">Rouvrir le dossier</button> }
        @else { <button class="lien" (click)="clore()">Clôturer le dossier</button> }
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

  protected readonly enCours = signal('');
  protected readonly erreur = signal('');
  private minuterie?: ReturnType<typeof setInterval>;

  /** Un nouveau message apparaît seul pendant que le dossier est ouvert. */
  ionViewWillEnter(): void {
    this.minuterie = setInterval(() => { const d = this.espace.dossier(); if (d && !document.hidden) this.espace.relire(d.id).catch(() => {}); }, RYTHME_MS);
  }
  ionViewWillLeave(): void { clearInterval(this.minuterie); }

  protected async ouvrir(p: PieceJointe): Promise<void> {
    this.enCours.set(p.id);
    this.erreur.set('');
    try {
      const adresse = await this.espace.fichier(p);
      this.ouverts.update((o) => ({ ...o, [p.id]: adresse }));
    } catch (e) {
      this.erreur.set(expliquer(e, 'Ce fichier n’a pas pu être ouvert.'));
    }
    this.enCours.set('');
  }

  private async changer(clos: boolean): Promise<void> {
    try {
      await this.espace.changerEtat(clos);
      this.nav.pop();
    } catch (e) {
      this.erreur.set(expliquer(e, 'Le changement n’a pas abouti.'));
    }
  }
  protected rouvrir(): Promise<void> { return this.changer(false); }

  protected async clore(): Promise<void> {
    const oui = await this.confirmation.demander(
      'Clôturer ce dossier ?',
      'La personne pourra le rouvrir en vous écrivant. Sans nouveau message, il sera supprimé dans 90 jours.',
      'Clôturer', 'Laisser ouvert');
    if (oui) await this.changer(true);
  }

  ngOnDestroy(): void { Object.values(this.ouverts()).forEach((a) => URL.revokeObjectURL(a)); }
}
