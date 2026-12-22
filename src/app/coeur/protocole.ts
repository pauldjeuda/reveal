/**
 * Protocole de Reveal. Aucune cryptographie maison : uniquement des fonctions de libsodium.
 *
 * K (64 octets) est tirée au hasard pour chaque dossier : 32 octets « aller » (étudiant vers référent),
 * 32 octets « retour ». Elle est fermée dans deux boîtes :
 *   - l'enveloppe, ouverte par la clé privée du référent ;
 *   - le casier, ouvert par le code de l'étudiant.
 * Un message de l'étudiant est chiffré avec K, puis fermé avec la clé publique du référent :
 * le code seul ne permet donc jamais de lire le signalement.
 */
import s from 'libsodium-wrappers-sumo';
import { ALPHABET } from './constantes.ts';

export type Sens = 'E' | 'R';
export type TypePiece = 'photo' | 'son' | 'video';
export interface PieceJointe { id: string; type: TypePiece; taille: number; duree: number; cle: string }
export interface Contenu { texte: string; pieces: PieceJointe[] }
export interface Chiffre { n: number; sens: Sens; corps: Uint8Array }
export interface Paire { publicKey: Uint8Array; privateKey: Uint8Array }
/**
 * Trois paires tirées du même code de secours, chacune pour un seul usage :
 * `boite` ouvre les dossiers d'un référent, `connexion` prouve son identité au serveur,
 * `annuaire` signe la liste des établissements et ne sert qu'à l'administrateur.
 */
export interface Cles { boite: Paire; connexion: Paire; annuaire: Paire }

const V = 'REVEALv1';
const BLOC = 65536;
const NONCE = 24;

const coller = (a: Uint8Array, b: Uint8Array): Uint8Array => {
  const r = new Uint8Array(a.length + b.length);
  r.set(a);
  r.set(b, a.length);
  return r;
};
const derive = (cle: Uint8Array, n: number) => s.crypto_kdf_derive_from_key(32, n, V, cle);
const etirer = (secret: string, sel: Uint8Array) =>
  s.crypto_pwhash(32, secret, sel, 3, 64 * 1024 * 1024, s.crypto_pwhash_ALG_ARGON2ID13);
const fermer = (m: Uint8Array, cle: Uint8Array) => {
  const nonce = s.randombytes_buf(NONCE);
  return coller(nonce, s.crypto_secretbox_easy(m, nonce, cle));
};
const ouvrir = (b: Uint8Array, cle: Uint8Array) => s.crypto_secretbox_open_easy(b.subarray(NONCE), b.subarray(0, NONCE), cle);

/** Lie chaque message à son dossier, à son sens et à son rang : impossible de le déplacer. */
const entete = (dossier: string, sens: Sens, n: number) => `${V}|${dossier}|${sens}|${n}`;
const chiffrer = (c: Contenu, cle: Uint8Array, ad: string) => {
  const nonce = s.randombytes_buf(NONCE);
  const clair = s.pad(s.from_string(JSON.stringify(c)), 1024);
  return coller(nonce, s.crypto_aead_xchacha20poly1305_ietf_encrypt(clair, ad, null, nonce, cle));
};
const dechiffrer = (b: Uint8Array, cle: Uint8Array, ad: string): Contenu =>
  JSON.parse(s.to_string(s.unpad(
    s.crypto_aead_xchacha20poly1305_ietf_decrypt(null, b.subarray(NONCE), ad, b.subarray(0, NONCE), cle), 1024)));

// ---------- Étudiant ----------

/** À partir du code : la clé du casier et le jeton qui demande le dossier au serveur. */
export const cleDuCode = (code: string) => {
  const maitre = etirer(code, s.crypto_generichash(16, `${V}|code`, null));
  return { casier: derive(maitre, 1), jeton: s.to_hex(derive(maitre, 2)) };
};

export const nouveauDossier = (code: string, cleReferent: Uint8Array) => {
  const k = s.randombytes_buf(64);
  const { casier, jeton } = cleDuCode(code);
  return { k, jeton, enveloppe: s.crypto_box_seal(k, cleReferent), casier: fermer(k, casier) };
};

export const ouvrirCasier = (casier: Uint8Array, cle: Uint8Array) => ouvrir(casier, cle);

export const ecrireEtudiant = (dossier: string, k: Uint8Array, n: number, c: Contenu, cleReferent: Uint8Array) =>
  s.crypto_box_seal(chiffrer(c, k.subarray(0, 32), entete(dossier, 'E', n)), cleReferent);

// ---------- Référent et administrateur ----------

const paire = ({ publicKey, privateKey }: Paire): Paire => ({ publicKey, privateKey });
const graine = (c: string, usage: string) => s.crypto_hash_sha256(`${V}|${usage}|${c}`);
const controle = (c: string) => {
  const h = graine(c, 'controle');
  return ALPHABET[h[0] & 31] + ALPHABET[h[1] & 31];
};

/** Code de secours : 26 signes au hasard (130 bits) et 2 de contrôle. */
export const nouveauSecours = (): string => {
  const c = Array.from(s.randombytes_buf(26), (o) => ALPHABET[o & 31]).join('');
  return c + controle(c);
};

/** Le même code de secours redonne toujours les mêmes clés. Rejette un code mal recopié. */
export const clesDuSecours = (secours: string): Cles => {
  const c = secours.slice(0, 26);
  if (controle(c) !== secours.slice(26)) throw new Error('controle');
  return {
    boite: paire(s.crypto_box_seed_keypair(graine(c, 'boite'))),
    connexion: paire(s.crypto_sign_seed_keypair(graine(c, 'connexion'))),
    annuaire: paire(s.crypto_sign_seed_keypair(graine(c, 'annuaire'))),
  };
};

/** Coffre du téléphone : le code de secours, verrouillé par la phrase secrète. */
export const verrouiller = (secours: string, phrase: string): string => {
  const sel = s.randombytes_buf(16);
  return s.to_base64(coller(sel, fermer(s.from_string(secours), etirer(phrase, sel))));
};
export const ouvrirCoffre = (coffre: string, phrase: string): string => {
  const b = s.from_base64(coffre);
  return s.to_string(ouvrir(b.subarray(16), etirer(phrase, b.subarray(0, 16))));
};

/** Réponse au défi du serveur : prouve que ce téléphone a la clé, sans l'envoyer. */
export const signerDefi = (defi: string, { privateKey }: Paire) => s.crypto_sign_detached(`${V}|connexion|${defi}`, privateKey);

export const ouvrirEnveloppe = (enveloppe: Uint8Array, { publicKey, privateKey }: Paire) =>
  s.crypto_box_seal_open(enveloppe, publicKey, privateKey);

export const ecrireReferent = (dossier: string, k: Uint8Array, n: number, c: Contenu) =>
  chiffrer(c, k.subarray(32), entete(dossier, 'R', n));

/** Déchiffre des messages. Un message modifié en route donne `null`. Sans `cles`, seules les réponses s'ouvrent. */
export const lire = (dossier: string, k: Uint8Array, messages: Chiffre[], cles?: Paire): (Contenu | null)[] =>
  messages.map(({ n, sens, corps }) => {
    try {
      const ad = entete(dossier, sens, n);
      return sens === 'R' ? dechiffrer(corps, k.subarray(32), ad) : dechiffrer(ouvrirEnveloppe(corps, cles!), k.subarray(0, 32), ad);
    } catch {
      return null;
    }
  });

/** Ouvre l'enveloppe et déchiffre en un seul appel : K et les messages. */
export const lireDossier = (dossier: string, enveloppe: Uint8Array, messages: Chiffre[], cles: Paire) => {
  const k = ouvrirEnveloppe(enveloppe, cles);
  return { k, contenus: lire(dossier, k, messages, cles) };
};

/** Brouillon du référent, fermé pour lui-même quand l'espace se verrouille. */
export const sceller = (texte: string, cle: Uint8Array) => s.crypto_box_seal(texte, cle);
export const desceller = (b: Uint8Array, cles: Paire) => s.to_string(ouvrirEnveloppe(b, cles));

// ---------- Vérification de la clé du référent ----------

export const texteQr = (id: string, cle: Uint8Array) => `REVEAL1|${id}|${s.to_base64(cle)}`;

/** 30 chiffres en 6 groupes de 5, à dicter si la caméra ne marche pas. */
export const empreinte = (cle: Uint8Array): string => {
  const h = s.crypto_generichash(30, coller(s.from_string(`${V}|empreinte|`), cle), null);
  return Array.from({ length: 6 }, (_, i) =>
    String(h.subarray(i * 5, i * 5 + 5).reduce((a, o) => a * 256 + o, 0) % 100000).padStart(5, '0')).join(' ');
};

// ---------- Annuaire signé ----------

export const signatureValide = (octets: Uint8Array, signature: Uint8Array, cle: string): boolean =>
  s.crypto_sign_verify_detached(signature, octets, s.from_base64(cle));

/** Seul le téléphone de l'administrateur a cette clé privée. */
export const signerAnnuaire = (octets: Uint8Array, { privateKey }: Paire) => s.crypto_sign_detached(octets, privateKey);

// ---------- Fichiers ----------

/** Par blocs de 64 Ko, avec une clé propre à chaque fichier. */
export const chiffrerFichier = (f: Uint8Array) => {
  const cle = s.crypto_secretstream_xchacha20poly1305_keygen();
  const { state, header } = s.crypto_secretstream_xchacha20poly1305_init_push(cle);
  const blocs = Math.max(1, Math.ceil(f.length / BLOC));
  const corps = new Uint8Array(header.length + f.length + blocs * s.crypto_secretstream_xchacha20poly1305_ABYTES);
  corps.set(header);
  for (let i = 0, p = header.length; i < blocs; i++) {
    const fin = i === blocs - 1 ? s.crypto_secretstream_xchacha20poly1305_TAG_FINAL : s.crypto_secretstream_xchacha20poly1305_TAG_MESSAGE;
    const c = s.crypto_secretstream_xchacha20poly1305_push(state, f.subarray(i * BLOC, (i + 1) * BLOC), null, fin);
    corps.set(c, p);
    p += c.length;
  }
  return { corps, cle: s.to_base64(cle) };
};

/** Rejette un bloc modifié, déplacé ou manquant : le dernier bloc doit porter la marque de fin. */
export const dechiffrerFichier = (corps: Uint8Array, cle: string): Uint8Array => {
  const plein = BLOC + s.crypto_secretstream_xchacha20poly1305_ABYTES;
  const etat = s.crypto_secretstream_xchacha20poly1305_init_pull(corps.subarray(0, NONCE), s.from_base64(cle));
  const blocs = Math.ceil((corps.length - NONCE) / plein);
  const f = new Uint8Array(corps.length - NONCE - blocs * s.crypto_secretstream_xchacha20poly1305_ABYTES);
  for (let i = 0; i < blocs; i++) {
    const r = s.crypto_secretstream_xchacha20poly1305_pull(etat, corps.subarray(NONCE + i * plein, NONCE + (i + 1) * plein), null);
    if (!r || (r.tag === s.crypto_secretstream_xchacha20poly1305_TAG_FINAL) !== (i === blocs - 1)) throw new Error('fichier');
    f.set(r.message, i * BLOC);
  }
  return f;
};
