import { Injectable } from '@angular/core';
import { AccesGarde, CoffreLocal } from '../services/coffre-local';

/** Mode démo : en mémoire vive seulement. TODO(android) : Keystore. */
@Injectable()
export class CoffreMemoire extends CoffreLocal {
  private acces: AccesGarde | null = null;
  garder(a: AccesGarde): void { this.acces = a; }
  lire(): AccesGarde | null { return this.acces; }
  effacer(): void { this.acces = null; }
}
