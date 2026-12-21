import { Dossier } from '../modeles/dossier';

/** Messages de l'étudiant que le référent n'a pas encore lus. */
export const nonLus = (d: Dossier): number => d.messages.filter((m) => m.sens === 'etudiant' && !m.lu && m.etat !== 'altere').length;

const rang = (d: Dossier): number => (d.statut === 'nouveau' ? 0 : d.statut === 'en_cours' ? (nonLus(d) > 0 ? 1 : 2) : 3);

/** Nouveaux, puis en cours avec messages non lus, puis en cours, puis clos ; du plus récent au plus ancien. */
export function trierDossiers(liste: readonly Dossier[]): Dossier[] {
  const dernier = (d: Dossier): number => Math.max(d.creeLe.getTime(), ...d.messages.map((m) => m.le.getTime()));
  return [...liste].sort((a, b) => rang(a) - rang(b) || dernier(b) - dernier(a));
}
