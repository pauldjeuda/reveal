/** 32 signes, sans I, L, O ni U : aucune confusion à la lecture. */
export const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export const TEXTE_MIN = 10;
export const TEXTE_MAX = 5000;
export const PIECES_MAX = 3;
export const VERROU_MS = 120_000;
/** Rythme de mise à jour d'un écran ouvert. */
export const RYTHME_MS = 15_000;

/** Taille maximale en octets et durée maximale en secondes. */
export const LIMITES = {
  photo: { octets: 5e6, duree: 0 },
  son: { octets: 10e6, duree: 300 },
  video: { octets: 25e6, duree: 60 },
};

/** Met une saisie au format des codes : majuscules, O lu 0, I et L lus 1, tout autre signe retiré. */
export const normaliser = (t: string): string =>
  t.toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-HJKMNP-TV-Z]/g, '');

export const tirerCode = (n: number): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(n)), (o) => ALPHABET[o & 31]).join('');

/** Base64 pour adresses, sans remplissage : le format par défaut de libsodium. */
export const enBase64 = (o: Uint8Array): string => {
  let t = '';
  for (const x of o) t += String.fromCharCode(x);
  return btoa(t).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
export const deBase64 = (t: string): Uint8Array =>
  Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export const identifiant = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (o) => o.toString(16).padStart(2, '0')).join('');

const formatJour = new Intl.DateTimeFormat('fr', { day: 'numeric', month: 'long' });
export const jour = (ms: number): string => formatJour.format(ms);
const formatHeure = new Intl.DateTimeFormat('fr', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
export const heure = (ms: number): string => formatHeure.format(ms);
export const poids = (o: number): string => (o < 1e5 ? `${Math.ceil(o / 1e3)} Ko` : `${(o / 1e6).toFixed(1).replace('.', ',')} Mo`);
export const duree = (sec: number): string => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
/** Pour chercher sans tenir compte des accents ni des majuscules. */
export const simplifier = (t: string): string => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
