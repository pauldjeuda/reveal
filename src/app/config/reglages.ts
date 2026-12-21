/**
 * Réglages de Reveal. Aucune de ces valeurs ne doit être écrite ailleurs.
 */
/**
 * Services fictifs et bandeau « Démonstration ». Tant que cette valeur est `true`, le build de production est refusé
 * (voir `garde-production.prod.ts`) : aucun serveur réel n'est branché, rien n'est chiffré ni protégé.
 */
export const MODE_DEMO = true;

export const REGLAGES = {
  MODE_DEMO, // services fictifs + bandeau « Démonstration »
  /**
   * ATTENTION, futur serveur : six caractères sont trop courts pour servir
   * seuls de clé de chiffrement. Un serveur piraté pourrait tous les essayer.
   * Le vrai protocole devra ajouter un second secret, ou revenir au format long.
   */
  FORMAT_CODE: 'court' as 'court' | 'long', // court = 6 caractères, long = 7 groupes de 4
  ALPHABET_CODE: '0123456789ABCDEFGHJKMNPQRSTVWXYZ', // sans I, L, O, U
  RECIT_MIN: 10,
  RECIT_MAX: 5000,
  PIECES_MAX: 3,
  PHOTO_MAX_MO: 5,
  SON_MAX_MO: 10,
  SON_MAX_S: 300,
  VIDEO_MAX_MO: 25,
  VIDEO_MAX_S: 60,
  PHRASE_MOTS_MIN: 5,
  VERROU_INACTIVITE_S: 120,
  ESSAIS_CODE_MAX: 5,
  PAUSE_CODE_S: 60,
  ATTENTES_PHRASE_S: [0, 0, 0, 30, 60, 300], // attente après chaque échec
  CONSERVATION_CLOS_J: 90,
  ACTUALISATION_CONVERSATION_S: 20,
};
