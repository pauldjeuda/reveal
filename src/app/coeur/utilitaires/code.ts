import { REGLAGES } from '../../config/reglages';

export type FormatCode = 'court' | 'long';
export const LONGUEUR_CODE: Record<FormatCode, number> = { court: 6, long: 28 };

/** Retourne la longueur du code du format actif. */
export function longueurCode(format: FormatCode = REGLAGES.FORMAT_CODE): number {
  return LONGUEUR_CODE[format];
}

/** Génère un code avec le générateur aléatoire du système. L'alphabet fait 32 caractères : pas de biais. */
export function genererCode(format: FormatCode = REGLAGES.FORMAT_CODE): string {
  const n = longueurCode(format);
  const octets = new Uint8Array(n);
  crypto.getRandomValues(octets);
  return Array.from(octets, (o) => REGLAGES.ALPHABET_CODE[o % REGLAGES.ALPHABET_CODE.length]).join('');
}

/** Majuscules, espaces et tirets ignorés, O → 0, I et L → 1. */
export function normaliserCode(saisie: string): string {
  return saisie
    .toUpperCase()
    .replace(/[\s\-–—]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
}

export function codeComplet(saisie: string, format: FormatCode = REGLAGES.FORMAT_CODE): boolean {
  const c = normaliserCode(saisie);
  return c.length === longueurCode(format) && [...c].every((x) => REGLAGES.ALPHABET_CODE.includes(x));
}

export function codesIdentiques(a: string, b: string): boolean {
  return normaliserCode(a) === normaliserCode(b);
}

/** Découpe un code long en 7 groupes de 4 (ou un code court en une seule suite). */
export function groupes(code: string, format: FormatCode = REGLAGES.FORMAT_CODE): string[] {
  const c = normaliserCode(code);
  if (format === 'court') return [c];
  return Array.from({ length: 7 }, (_, i) => c.slice(i * 4, i * 4 + 4));
}

/** Ajoute un espace tous les 4 caractères (saisie du format long). */
export function espacerPar4(saisie: string): string {
  return (normaliserCode(saisie).slice(0, 28).match(/.{1,4}/g) ?? []).join(' ');
}

/** Un index de groupe tiré au hasard, pour la vérification du format long. */
export function groupeAuHasard(): number {
  const o = new Uint8Array(1);
  crypto.getRandomValues(o);
  return o[0] % 7;
}

export function genererId(): string {
  return crypto.randomUUID();
}
