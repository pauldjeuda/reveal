export const DANGER = 'Je ne me sens pas en sécurité.';
const AIDE = 'Non, j’ai besoin d’aide.';

/** Phrases validées. Chacune s'ajoute telle quelle au texte, puis se modifie. */
export const PHRASES_RECIT = [
  { theme: 'Qui', phrases: ['Je suis victime.', 'Je suis témoin.'] },
  { theme: 'Les faits', phrases: ['Moqueries ou insultes.', 'Menaces.', 'Photos ou messages diffusés.', 'Gestes ou demandes à caractère sexuel.', 'Pression liée à une note ou à un stage.'] },
  { theme: 'Le lieu', phrases: ['En cours.', 'Sur le campus.', 'En ligne.'] },
  { theme: 'La durée', phrases: ['Cette semaine.', 'Depuis plusieurs semaines.', 'Depuis plusieurs mois.'] },
];
export const PHRASES_ETUDIANT = ['Oui, je suis en sécurité.', AIDE, 'Je préfère rester anonyme.'];
export const PHRASES_REFERENT = [
  'Merci de m’avoir écrit. Je prends votre message au sérieux.',
  'Vous n’êtes pas obligé de donner votre nom.',
  'Êtes-vous en sécurité aujourd’hui ?',
  'Pouvez-vous préciser quand et où cela s’est passé ?',
  'Que souhaitez-vous qu’il se passe maintenant ?',
  'Voici vers qui vous tourner :',
];

export const signaleDanger = (texte: string): boolean => texte.includes(DANGER) || texte.includes(AIDE);
/** Ajoute la phrase si elle manque, la retire sinon. */
export const basculer = (texte: string, phrase: string): string =>
  texte.includes(phrase) ? texte.replace(phrase, '').replace(/ {2,}/g, ' ').trim() : `${texte.trimEnd()} ${phrase} `.trimStart();

/**
 * Numéros du Cameroun, relevés le 22 décembre 2026 sur des pages officielles étrangères et dans Cameroon Tribune.
 * Tant que l'équipe ne les a pas confirmés, le bouton « Appeler » reste désactivé.
 */
export const NUMEROS_CONFIRMES = false;
export const URGENCES = [
  { nom: 'Police', numero: '117' },
  { nom: 'Gendarmerie', numero: '113' },
  { nom: 'Assistance médicale', numero: '119' },
  { nom: 'Pompiers', numero: '118' },
];
