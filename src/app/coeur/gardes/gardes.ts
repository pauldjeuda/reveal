import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ROUTES } from '../../config/routes';
import { BrouillonStore } from '../etat/brouillon.store';
import { EnvoiService } from '../etat/envoi.service';
import { ReglagesPersistants } from '../etat/reglages-persistants';
import { SessionEtudiantStore } from '../etat/session-etudiant.store';
import { SessionReferentStore } from '../etat/session-referent.store';

/** E4 et suivants : l'établissement doit être connu, sinon E3. */
export const etablissementConnu: CanActivateFn = () => {
  const r = inject(Router);
  return inject(ReglagesPersistants).etablissement() ? true : r.parseUrl(ROUTES.scan);
};

/** E5, E6, E7 : l'étape précédente doit être faite, sinon la première étape manquante. */
export const etapeFaite = (etape: 'recit' | 'code' | 'envoi'): CanActivateFn => () => {
  const r = inject(Router);
  const b = inject(BrouillonStore);
  if (!inject(ReglagesPersistants).etablissement()) return r.parseUrl(ROUTES.scan);
  if (!b.referentId()) return r.parseUrl(ROUTES.referent);
  if (etape === 'recit') return true;
  if (!b.texteValide()) return r.parseUrl(ROUTES.recit);
  if (etape === 'code') return true;
  const e = inject(EnvoiService).etat();
  if (e !== 'repos') return true; // envoi en cours, confirmé ou en échec : on peut y revenir
  return b.codeVerifie() ? true : r.parseUrl(ROUTES.codeReprise);
};

/** E9 : un dossier doit être ouvert en mémoire, sinon E8. */
export const dossierOuvert: CanActivateFn = () => (inject(SessionEtudiantStore).dossier() ? true : inject(Router).parseUrl(ROUTES.reprendre));

/** R5, R6, R7 : l'espace doit être déverrouillé, sinon R3. */
export const referentDeverrouille: CanActivateFn = () => (inject(SessionReferentStore).deverrouille() ? true : inject(Router).parseUrl(ROUTES.refDeverrouillage));

/** R2 : une activation doit être en cours, sinon R1. */
export const activationEnCours: CanActivateFn = () => (inject(SessionReferentStore).activationEnCours() ? true : inject(Router).parseUrl(ROUTES.refActivation));

/** R4a : un code de secours doit avoir été saisi, sinon R4. */
export const restaurationEnCours: CanActivateFn = () => (inject(SessionReferentStore).restauration() ? true : inject(Router).parseUrl(ROUTES.refRestaurer));
