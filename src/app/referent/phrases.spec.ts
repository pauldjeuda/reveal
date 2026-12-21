import { describe, expect, it } from 'vitest';
import { compterMots, messageMots, motsManquants } from './phrases';

describe('phrase secrète', () => {
  it('compte les mots malgré les espaces multiples', () => { expect(compterMots('  le  fleuve coule ')).toBe(3); expect(compterMots('')).toBe(0); });
  it('exige cinq mots', () => {
    expect(motsManquants('le fleuve coule vers la mer')).toBe(0);
    expect(motsManquants('le fleuve')).toBe(3);
  });
  it('accorde le message au singulier', () => {
    expect(messageMots('un deux trois quatre')).toBe('Il manque 1 mot.');
    expect(messageMots('un deux')).toBe('Il manque 3 mots.');
    expect(messageMots('un deux trois quatre cinq')).toBe('');
  });
});
