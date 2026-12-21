import { Injectable, inject, signal } from '@angular/core';
import { REGLAGES } from '../../config/reglages';
import { ROUTES } from '../../config/routes';
import { PieceJointe } from '../modeles/piece-jointe';
import { NavService } from '../utilitaires/nav.service';
import { BrouillonStore } from './brouillon.store';

export type CibleJoint = 'recit' | 'conversation' | 'referent';

/**
 * Parcours « Joindre un fichier » : il part d'un écran (récit, conversation, dossier du référent),
 * passe par l'aperçu ou l'enregistrement, et revient à l'écran d'origine avec le fichier ajouté.
 */
@Injectable({ providedIn: 'root' })
export class JointService {
  private readonly nav = inject(NavService);
  private readonly brouillon = inject(BrouillonStore);
  cible: CibleJoint = 'recit';
  urlRetour: string = ROUTES.recit;
  /** Fichier choisi, en attente d'aperçu. */
  readonly source = signal<Blob | null>(null);
  /** Pièces préparées pour le prochain message d'une conversation. */
  readonly enAttente = signal<PieceJointe[]>([]);

  demarrer(cible: CibleJoint, urlRetour: string): void {
    this.cible = cible;
    this.urlRetour = urlRetour;
  }

  routeApercu(): string {
    return { recit: ROUTES.apercuSignalement, conversation: ROUTES.apercuDossier, referent: ROUTES.refApercu }[this.cible];
  }
  routeSon(): string {
    return { recit: ROUTES.sonSignalement, conversation: ROUTES.sonDossier, referent: ROUTES.refSon }[this.cible];
  }

  pieces(): PieceJointe[] {
    return this.cible === 'recit' ? this.brouillon.pieces() : this.enAttente();
  }
  complet(cible: CibleJoint = this.cible): boolean {
    return (cible === 'recit' ? this.brouillon.pieces() : this.enAttente()).length >= REGLAGES.PIECES_MAX;
  }

  ajouter(piece: PieceJointe): void {
    if (this.cible === 'recit') this.brouillon.pieces.update((p) => [...p, piece]);
    else this.enAttente.update((p) => [...p, piece]);
  }

  retirer(id: string, cible: CibleJoint): PieceJointe | undefined {
    const liste = cible === 'recit' ? this.brouillon.pieces : this.enAttente;
    const piece = liste().find((p) => p.id === id);
    liste.update((p) => p.filter((x) => x.id !== id));
    return piece;
  }
  remettre(piece: PieceJointe, cible: CibleJoint): void {
    (cible === 'recit' ? this.brouillon.pieces : this.enAttente).update((p) => [...p, piece]);
  }

  vider(): void {
    this.source.set(null);
    this.enAttente.set([]);
  }

  retourner(): Promise<void> {
    this.source.set(null);
    return this.nav.aller(this.urlRetour, 'arriere');
  }
}
