/** Clés et signatures avec le module crypto de Node. Mêmes calculs que `src/app/coeur/protocole.ts`, vérifiés par les tests. */
import { createCipheriv, createDecipheriv, createHash, createHmac, createPrivateKey, createPublicKey, randomBytes, verify } from 'node:crypto';

const V = 'REVEALv1';
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const sha256 = (t: string) => createHash('sha256').update(t).digest();

/** Code de secours : 26 signes au hasard (130 bits) et 2 de contrôle. */
export const nouveauSecours = (): string => {
  const c = Array.from(randomBytes(26), (o) => ALPHABET[o & 31]).join('');
  const h = sha256(`${V}|controle|${c}`);
  return c + ALPHABET[h[0] & 31] + ALPHABET[h[1] & 31];
};

/** Clé publique Ed25519 tirée d'un code de secours, pour un usage donné. */
export const clePublique = (secours: string, usage: 'connexion' | 'annuaire'): string => {
  const graine = sha256(`${V}|${usage}|${secours.slice(0, 26)}`);
  const privee = createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), graine]), format: 'der', type: 'pkcs8' });
  return createPublicKey(privee).export({ format: 'der', type: 'spki' }).subarray(-32).toString('base64url');
};

export const signatureValide = (octets: Uint8Array, signature: Uint8Array, cle: Uint8Array): boolean =>
  cle.length === 32 && signature.length === 64 &&
  verify(null, octets, createPublicKey({ key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), cle]), format: 'der', type: 'spki' }), signature);

export const messageConnexion = (defi: string): Buffer => Buffer.from(`${V}|connexion|${defi}`);

/** Empreinte avec une clé gardée hors de la base : une copie de la base ne permet pas d'essayer des codes. */
export const empreinte = (cle: Buffer, usage: string, valeur: string): Buffer => createHmac('sha256', cle).update(`${usage}|${valeur}`).digest();

/** Seconde serrure du casier, fermée par le serveur. */
export const fermer = (cle: Buffer, clair: Uint8Array, lien: string): Buffer => {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', cle, iv).setAAD(Buffer.from(lien));
  const corps = Buffer.concat([c.update(clair), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), corps]);
};
export const ouvrir = (cle: Buffer, boite: Uint8Array, lien: string): Buffer => {
  const d = createDecipheriv('aes-256-gcm', cle, boite.subarray(0, 12)).setAAD(Buffer.from(lien)).setAuthTag(boite.subarray(12, 28));
  return Buffer.concat([d.update(boite.subarray(28)), d.final()]);
};
