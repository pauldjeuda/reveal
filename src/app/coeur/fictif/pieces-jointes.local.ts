import { Injectable } from '@angular/core';
import { REGLAGES } from '../../config/reglages';
import { PieceJointe } from '../modeles/piece-jointe';
import { genererId } from '../utilitaires/code';
import { FichierIllisible, FichierTropLourd } from '../services/erreurs';
import { PiecesJointesService } from '../services/pieces-jointes.service';

const MAX_OCTETS = REGLAGES.PHOTO_MAX_MO * 1_048_576;

/** Traitement réel et local des fichiers : rien ne quitte le téléphone. */
@Injectable()
export class PiecesJointesLocales extends PiecesJointesService {
  async preparerPhoto(source: Blob): Promise<PieceJointe> {
    let image: ImageBitmap;
    try {
      image = await createImageBitmap(source);
    } catch {
      throw new FichierIllisible();
    }
    let cote = Math.min(2048, Math.max(image.width, image.height));
    let qualite = 0.85;
    for (let essai = 0; essai < 6; essai++) {
      const echelle = Math.min(1, cote / Math.max(image.width, image.height));
      const toile = document.createElement('canvas');
      toile.width = Math.max(1, Math.round(image.width * echelle));
      toile.height = Math.max(1, Math.round(image.height * echelle));
      toile.getContext('2d')?.drawImage(image, 0, 0, toile.width, toile.height);
      // Réencoder dans une toile supprime position, date et modèle de l'appareil.
      const blob = await new Promise<Blob | null>((ok) => toile.toBlob(ok, 'image/jpeg', qualite));
      if (!blob) throw new FichierIllisible();
      if (blob.size <= MAX_OCTETS) {
        image.close();
        return { id: genererId(), type: 'photo', octets: blob.size, blob };
      }
      cote = Math.round(cote * 0.75);
      qualite = Math.max(0.5, qualite - 0.1);
    }
    image.close();
    throw new FichierTropLourd();
  }
  depuisSon(blob: Blob, dureeS: number): PieceJointe { return { id: genererId(), type: 'son', octets: blob.size, dureeS, blob }; }
  depuisVideo(blob: Blob, dureeS: number): PieceJointe { return { id: genererId(), type: 'video', octets: blob.size, dureeS, blob }; }
  liberer(piece: PieceJointe): void { delete piece.blob; }
}
