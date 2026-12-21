import { Observable } from 'rxjs';
import { Brouillon, Dossier, Progression } from '../modeles/dossier';
import { Message } from '../modeles/message';
import { PieceJointe } from '../modeles/piece-jointe';

/**
 * Contrat côté étudiant. Les composants passent toujours par cette interface injectée,
 * jamais par l'implémentation fictive.
 * TODO(serveur) : chiffrer le texte et les pièces sur le téléphone avant tout envoi. Aucun chiffrement « provisoire » ici.
 */
export abstract class DossiersService {
  /** Émet la progression de 0 à 100, puis termine. Rejette HorsConnexion, TropDeDemandes ou ServiceIndisponible. */
  abstract deposer(b: Brouillon): Observable<Progression>;
  /** Rejette CodeInconnu. */
  abstract ouvrir(code: string): Promise<Dossier>;
  abstract envoyer(dossierId: string, texte: string, pieces: PieceJointe[]): Promise<Message>;
  abstract revelerIdentite(dossierId: string, nom: string): Promise<void>;
  abstract actualiser(dossierId: string): Promise<Dossier>;
  /** Marque comme lus les messages du référent. */
  abstract marquerLus(dossierId: string): Promise<void>;
}
