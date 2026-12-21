import { REGLAGES } from '../../config/reglages';
import { Dossier } from '../modeles/dossier';
import { Message } from '../modeles/message';
import { ilYaJours } from '../utilitaires/duree';

/** Valeurs de démonstration, par format de code. */
export const DEMO = {
  court: { reprise: 'K7Q2MX', clos: 'C9QS22', secours: 'V8HN4T', alerte: 'A1T3R7' },
  long: {
    reprise: 'K7QM2XHD9RTA4VNEPC6W8BJS3FYG',
    clos: 'C9QS22HK4M7T8VPD3NRX6WBJ5FZE',
    secours: 'V8HN4TQ2KM6XC9PD3ZRB5WJS7FYE',
    alerte: 'A1T3R7MQ5XK2D8HV4NCP6WJB9ZEF',
  },
  activation: 'ACT4VE',
  phrase: 'le fleuve coule vers la mer',
  /** Valeur de démonstration en plus : un espace désactivé par l'administrateur. */
  phraseDesactivee: 'cet espace est désactivé par administration',
};

export const codeDemo = (cle: keyof typeof DEMO.court): string => DEMO[REGLAGES.FORMAT_CODE][cle];

const TEXTE_1 = 'Depuis la rentrée, une personne de mon groupe publie des photos de moi avec des moqueries.';
const TEXTE_2 = 'Merci de m’avoir écrit. Vous n’avez pas à me dire votre nom. Êtes-vous en sécurité aujourd’hui ?';
const TEXTE_3 = 'Oui. Mais je ne vais plus aux travaux dirigés.';
const TEXTE_4 = 'Je comprends. Savez-vous où ces photos sont publiées ?';

let n = 0;
const m = (sens: Message['sens'], numero: number, texte: string, jours: number, lu = true, etat: Message['etat'] = 'envoye', pieces: Message['pieces'] = []): Message => ({
  id: `m${++n}`, sens, numero, texte, le: ilYaJours(jours), etat, pieces, lu,
});

/** Les quatre dossiers côté référent. Les dates sont calculées par rapport au jour courant. */
export function jeuDeDossiers(): Dossier[] {
  return [
    {
      id: 'd-a41f', court: 'A41F', referentId: 'T1', statut: 'nouveau', creeLe: ilYaJours(2),
      messages: [m('etudiant', 1, TEXTE_1, 2, false, 'envoye', [{ id: 'son-a41f', type: 'son', octets: 84_000, dureeS: 42 }])],
    },
    {
      id: 'd-7c02', court: '7C02', referentId: 'T1', statut: 'en_cours', creeLe: ilYaJours(6),
      messages: [
        m('etudiant', 1, 'Bonjour. Je préfère ne pas donner mon nom.', 6),
        m('referent', 2, 'Merci de m’avoir écrit. Pouvez-vous me dire ce qui se passe ?', 5),
        m('etudiant', 3, TEXTE_3, 1, false),
        m('etudiant', 4, 'Cela recommence chaque semaine.', 1, false),
      ],
    },
    {
      id: 'd-d58b', court: 'D58B', referentId: 'T1', statut: 'en_cours', creeLe: ilYaJours(4),
      messages: [
        m('etudiant', 1, TEXTE_1, 4),
        m('referent', 2, TEXTE_2, 3),
        m('etudiant', 3, TEXTE_3, 2),
        m('referent', 4, TEXTE_4, 1, false),
      ],
    },
    {
      id: 'd-e9b3', court: 'E9B3', referentId: 'T1', statut: 'clos', creeLe: ilYaJours(40), closLe: ilYaJours(REGLAGES.CONSERVATION_CLOS_J - 61),
      messages: [
        m('etudiant', 1, TEXTE_1, 40),
        m('referent', 2, 'Nous avons fait le point ensemble. Je reste disponible si cela recommence.', 30),
        m('etudiant', 3, 'Merci pour votre écoute.', 30),
      ],
    },
    {
      // Valeur de démonstration en plus : un message altéré et un numéro manquant (états E9b).
      id: 'd-t7r3', court: 'T7R3', referentId: 'T1', statut: 'en_cours', creeLe: ilYaJours(3),
      messages: [
        m('etudiant', 1, TEXTE_1, 3),
        m('referent', 2, 'altéré', 2, true, 'altere'),
        m('etudiant', 4, TEXTE_3, 1),
      ],
    },
  ];
}

/** Associe les codes de reprise de démonstration aux dossiers. */
export function codesDeDemo(): Array<[string, string]> {
  return [
    [codeDemo('reprise'), 'd-d58b'],
    [codeDemo('clos'), 'd-e9b3'],
    [codeDemo('alerte'), 'd-t7r3'],
  ];
}
