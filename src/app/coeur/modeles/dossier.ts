import { Message } from './message';
import { PieceJointe } from './piece-jointe';
export type Statut = 'nouveau' | 'en_cours' | 'clos';
export interface Dossier {
  id: string; court: string; referentId: string; statut: Statut;
  creeLe: Date; closLe?: Date; identite?: string; identiteLe?: Date; messages: Message[];
}
export interface Brouillon {
  referentId?: string; texte: string; pieces: PieceJointe[]; code?: string; garderAcces: boolean;
  /** Identifiant d'envoi : un nouvel essai ne crée jamais deux dossiers. */
  idDepot?: string;
}
export type Progression = number;
