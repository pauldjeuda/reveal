import { describe, expect, it } from 'vitest';
import { REGLAGES } from '../../config/reglages';
import { codeComplet, codesIdentiques, espacerPar4, genererCode, groupes, normaliserCode } from './code';

describe('codes de reprise', () => {
  it('génère 6 caractères au format court et 28 au format long, tous dans l’alphabet', () => {
    for (const [format, n] of [['court', 6], ['long', 28]] as const) {
      for (let i = 0; i < 50; i++) {
        const c = genererCode(format);
        expect(c).toHaveLength(n);
        expect([...c].every((x) => REGLAGES.ALPHABET_CODE.includes(x))).toBe(true);
      }
    }
  });
  it('n’utilise ni I, L, O ni U', () => {
    for (const x of 'ILOU') expect(REGLAGES.ALPHABET_CODE).not.toContain(x);
  });
  it('normalise : majuscules, espaces et tirets ignorés, O→0, I et L→1', () => {
    expect(normaliserCode('k7q 2-mx')).toBe('K7Q2MX');
    expect(normaliserCode('oil0')).toBe('0110');
  });
  it('reconnaît un code complet selon le format', () => {
    expect(codeComplet('K7Q2MX', 'court')).toBe(true);
    expect(codeComplet('K7Q2M', 'court')).toBe(false);
    expect(codeComplet(genererCode('long'), 'long')).toBe(true);
    expect(codeComplet('K7Q2MX', 'long')).toBe(false);
  });
  it('compare deux codes sans tenir compte de la forme saisie', () => {
    expect(codesIdentiques('k7q2mx', 'K7Q 2MX')).toBe(true);
    expect(codesIdentiques('K7Q2MX', 'K7Q2MY')).toBe(false);
  });
  it('découpe un code long en 7 groupes de 4', () => {
    const g = groupes(genererCode('long'), 'long');
    expect(g).toHaveLength(7);
    expect(g.every((x) => x.length === 4)).toBe(true);
    expect(espacerPar4('K7QM2XHD9RTA4VNEPC6W8BJS3FYG').split(' ')).toHaveLength(7);
  });
});
