import { Etablissement } from '../modeles/etablissement';

export abstract class EtablissementService {
  /** Lit le contenu d'un QR code Reveal. Rejette QrInvalide pour tout ce qui n'a pas la forme attendue. */
  abstract lireQr(contenu: string): Etablissement;
}
