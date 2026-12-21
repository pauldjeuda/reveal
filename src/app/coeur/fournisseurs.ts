import { Provider } from '@angular/core';
import { REGLAGES } from '../config/reglages';
import { CoffreMemoire } from './fictif/coffre-memoire';
import { DossiersFictif } from './fictif/dossiers.fictif';
import { EspaceReferentFictif } from './fictif/espace-referent.fictif';
import { EtablissementFictif } from './fictif/etablissement.fictif';
import { PiecesJointesLocales } from './fictif/pieces-jointes.local';
import { CoffreLocal } from './services/coffre-local';
import { DossiersService } from './services/dossiers.service';
import { EtablissementService } from './services/etablissement.service';
import { PiecesJointesService } from './services/pieces-jointes.service';
import { EspaceReferentService } from './services/referent.service';

/** Branche les services. Aucune implémentation réelle n'existe encore : le mode démo est obligatoire. */
export function fournisseursServices(): Provider[] {
  if (!REGLAGES.MODE_DEMO) throw new Error('Aucun serveur réel n’est branché : MODE_DEMO doit rester à true.');
  return [
    { provide: DossiersService, useClass: DossiersFictif },
    { provide: EspaceReferentService, useClass: EspaceReferentFictif },
    { provide: EtablissementService, useClass: EtablissementFictif },
    { provide: PiecesJointesService, useClass: PiecesJointesLocales },
    { provide: CoffreLocal, useClass: CoffreMemoire },
  ];
}
