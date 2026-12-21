/** Accès gardé sur ce téléphone. */
export interface AccesGarde { dossierId: string; code: string }

/**
 * Coffre local. En mode démo, l'accès est gardé en mémoire seulement.
 * TODO(android) : stocker dans le Keystore Android, derrière une authentification de l'appareil.
 */
export abstract class CoffreLocal {
  abstract garder(acces: AccesGarde): void;
  abstract lire(): AccesGarde | null;
  abstract effacer(): void;
}
