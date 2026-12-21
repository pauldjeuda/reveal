import { describe, expect, it } from 'vitest';
import { Dossier, Statut } from '../modeles/dossier';
import { Message } from '../modeles/message';
import { ilYaJours } from './duree';
import { nonLus, trierDossiers } from './tri';

const msg = (sens: Message['sens'], lu: boolean, jours: number): Message => ({ id: `${Math.random()}`, sens, numero: 1, texte: 'x', le: ilYaJours(jours), etat: 'envoye', pieces: [], lu });
const dos = (id: string, statut: Statut, messages: Message[], jours = 3): Dossier => ({ id, court: id, referentId: 'T1', statut, creeLe: ilYaJours(jours), messages });

describe('tri de la liste des dossiers', () => {
  it('place les nouveaux, puis les en cours non lus, puis les en cours, puis les clos', () => {
    const liste = [
      dos('clos', 'clos', [msg('etudiant', true, 1)]),
      dos('calme', 'en_cours', [msg('etudiant', true, 1)]),
      dos('nonlu', 'en_cours', [msg('etudiant', false, 5)]),
      dos('neuf', 'nouveau', [msg('etudiant', false, 9)], 9),
    ];
    expect(trierDossiers(liste).map((d) => d.id)).toEqual(['neuf', 'nonlu', 'calme', 'clos']);
  });
  it('trie à égalité du plus récent au plus ancien et ne modifie pas la liste d’origine', () => {
    const a = dos('a', 'en_cours', [msg('etudiant', true, 8)]);
    const b = dos('b', 'en_cours', [msg('etudiant', true, 2)]);
    const liste = [a, b];
    expect(trierDossiers(liste).map((d) => d.id)).toEqual(['b', 'a']);
    expect(liste.map((d) => d.id)).toEqual(['a', 'b']);
  });
  it('ne compte comme non lus que les messages de l’étudiant', () => {
    expect(nonLus(dos('x', 'en_cours', [msg('etudiant', false, 1), msg('referent', false, 1), msg('etudiant', true, 1)]))).toBe(1);
  });
});
