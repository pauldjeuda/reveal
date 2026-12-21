import { PieceJointe } from '../modeles/piece-jointe';

export abstract class PiecesJointesService {
  /** Réencode en JPEG (retire position, date et modèle), réduit si besoin. Rejette FichierIllisible ou FichierTropLourd. */
  abstract preparerPhoto(source: Blob): Promise<PieceJointe>;
  abstract depuisSon(blob: Blob, dureeS: number): PieceJointe;
  abstract depuisVideo(blob: Blob, dureeS: number): PieceJointe;
  /** Libère l'objet Blob : à appeler quand la pièce n'est plus utilisée. */
  abstract liberer(piece: PieceJointe): void;
}
