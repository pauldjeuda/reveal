import { PieceJointe } from './piece-jointe';
export type Sens = 'etudiant' | 'referent';
export type EtatMessage = 'envoi' | 'envoye' | 'echec' | 'altere';
export interface Message {
  id: string; sens: Sens; numero: number; texte: string; le: Date;
  etat: EtatMessage; pieces: PieceJointe[]; lu: boolean;
}
