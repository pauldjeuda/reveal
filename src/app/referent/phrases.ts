import { REGLAGES } from '../config/reglages';
import { t } from '../coeur/utilitaires/textes';

/** Nombre de mots d'une phrase secrète. */
export const compterMots = (p: string): number => p.trim().split(/\s+/).filter(Boolean).length;
export const motsManquants = (p: string): number => Math.max(0, REGLAGES.PHRASE_MOTS_MIN - compterMots(p));
export const messageMots = (p: string): string => {
  const n = motsManquants(p);
  return n === 0 ? '' : t(n === 1 ? 'ref.phraseCourte1' : 'ref.phraseCourte', { n });
};
