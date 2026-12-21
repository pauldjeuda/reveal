import { describe, expect, it } from 'vitest';
import { heure, ilYaJours, joursRestants, minutesSecondes, separateurJour, taille } from './duree';

describe('durées et dates', () => {
  it('formate une durée', () => { expect(minutesSecondes(42)).toBe('0:42'); expect(minutesSecondes(125)).toBe('2:05'); });
  it('formate l’heure comme « 10 h 42 »', () => { expect(heure(new Date(2026, 0, 5, 10, 42))).toBe('10 h 42'); expect(heure(new Date(2026, 0, 5, 9, 5))).toBe('9 h 05'); });
  it('compte les jours avant suppression d’un dossier clos', () => {
    const maintenant = new Date(2026, 5, 30, 12);
    expect(joursRestants(ilYaJours(29, maintenant), 90, maintenant)).toBe(61);
    expect(joursRestants(maintenant, 90, maintenant)).toBe(90);
    expect(joursRestants(ilYaJours(200, maintenant), 90, maintenant)).toBe(0);
  });
  it('nomme aujourd’hui et hier', () => {
    const m = new Date(2026, 5, 30, 12);
    expect(separateurJour(m, m)).toBe('Aujourd’hui');
    expect(separateurJour(ilYaJours(1, m), m)).toBe('Hier');
    expect(separateurJour(ilYaJours(3, m), m)).toBe('27 juin');
  });
  it('formate une taille', () => { expect(taille(2048)).toBe('2 Ko'); expect(taille(2_621_440)).toBe('2,5 Mo'); });
});
