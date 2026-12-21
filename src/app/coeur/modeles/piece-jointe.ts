export type TypePiece = 'photo' | 'son' | 'video';
export interface PieceJointe { id: string; type: TypePiece; octets: number; dureeS?: number; blob?: Blob }
