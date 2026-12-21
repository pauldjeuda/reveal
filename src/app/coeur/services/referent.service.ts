import { Dossier, Statut } from '../modeles/dossier';
import { Message } from '../modeles/message';
import { PieceJointe } from '../modeles/piece-jointe';

/**
 * Contrat côté référent.
 * TODO(serveur) : la phrase secrète déverrouille un coffre local (Android Keystore) ; elle ne quitte jamais le téléphone.
 */
export abstract class EspaceReferentService {
  /** Rejette CodeActivationInvalide. */
  abstract activer(code: string, phrase: string): Promise<{ codeSecours: string }>;
  /** Rejette PhraseIncorrecte ou EspaceDesactive. */
  abstract deverrouiller(phrase: string): Promise<void>;
  abstract restaurer(codeSecours: string, nouvellePhrase: string): Promise<void>;
  abstract verifierCodeSecours(code: string): Promise<boolean>;
  abstract lister(): Promise<Dossier[]>;
  /** Ouvre un dossier : les messages deviennent lus, un dossier « Nouveau » passe « En cours ». */
  abstract ouvrir(id: string): Promise<Dossier>;
  abstract repondre(id: string, texte: string, pieces: PieceJointe[]): Promise<Message>;
  abstract changerStatut(id: string, statut: Statut): Promise<void>;
  abstract empreinte(): string;
  abstract verrouiller(): void;
}
