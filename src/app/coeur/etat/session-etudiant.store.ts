import { Injectable, signal } from '@angular/core';
import { Dossier } from '../modeles/dossier';

/** État de la session de l'étudiant, en mémoire vive. Les messages quittent la mémoire quand on quitte la conversation. */
@Injectable({ providedIn: 'root' })
export class SessionEtudiantStore {
  readonly dossier = signal<Dossier | null>(null);
  /** Brouillon du message de la conversation : survit à « Urgence ». */
  readonly messageEnCours = signal('');
  /** Code de reprise en cours de saisie : survit à « Urgence ». */
  readonly saisieReprise = signal('');
  readonly essaisRestants = signal<number | null>(null);
  readonly pauseJusqua = signal(0);
  /** Après un scan lancé depuis la reprise, on y revient. */
  readonly scanRetour = signal<string | null>(null);
  /** Le coin du logo se soulève à la première apparition de la session. */
  readonly logoAnime = signal(false);
  readonly accesGardeNonLu = signal(false);
  /** Vrai si l'affiche vient d'être scannée dans ce parcours (le retour de E4 mène alors à E3). */
  readonly scanRecent = signal(false);
  /** Vrai si l'étudiant a choisi « Garder l'accès » pour la conversation ouverte. */
  readonly garde = signal(false);

  quitterConversation(): void {
    this.dossier.update((d) => {
      d?.messages.forEach((m) => m.pieces.forEach((p) => delete p.blob));
      return null;
    });
    this.messageEnCours.set('');
  }

  toutOublier(): void {
    this.quitterConversation();
    this.saisieReprise.set('');
    this.essaisRestants.set(null);
    this.pauseJusqua.set(0);
    this.scanRetour.set(null);
    this.logoAnime.set(false);
    this.accesGardeNonLu.set(false);
    this.garde.set(false);
    this.scanRecent.set(false);
  }
}
