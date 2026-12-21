import { Injectable, signal } from '@angular/core';
import { Dossier, Statut } from '../modeles/dossier';

export type Filtre = 'tous' | Statut;

/** État de l'espace référent, en mémoire vive. Verrouiller vide tout. */
@Injectable({ providedIn: 'root' })
export class SessionReferentStore {
  readonly espaceActive = signal(false);
  readonly deverrouille = signal(false);
  readonly activationEnCours = signal(false);
  /** Code de secours affiché une seule fois, juste après l'activation (jamais depuis un écran verrouillé). */
  readonly codeSecoursAffiche = signal<string | null>(null);
  readonly dossiers = signal<Dossier[]>([]);
  readonly filtre = signal<Filtre>('tous');
  readonly derniereVerification = signal<Date | null>(null);
  readonly echecsPhrase = signal(0);
  readonly attenteJusqua = signal(0);
  readonly desactive = signal(false);
  /** Réponse en cours dans un dossier. */
  readonly reponse = signal('');
  /** Code de secours en cours de saisie pour une restauration. */
  readonly restauration = signal<string | null>(null);
  readonly logoAnime = signal(false);

  verrouiller(): void {
    this.deverrouille.set(false);
    this.dossiers.set([]);
    this.reponse.set('');
    this.codeSecoursAffiche.set(null);
    this.restauration.set(null);
    this.derniereVerification.set(null);
  }

  toutOublier(): void {
    this.verrouiller();
    this.espaceActive.set(false);
    this.activationEnCours.set(false);
    this.echecsPhrase.set(0);
    this.attenteJusqua.set(0);
    this.filtre.set('tous');
  }
}
