import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { Dossier } from '../modeles/dossier';
import { SessionEtudiantStore } from './session-etudiant.store';
import { SessionReferentStore } from './session-referent.store';

const dossier = (): Dossier => ({ id: 'd', court: 'D', referentId: 'T1', statut: 'en_cours', creeLe: new Date(), messages: [
  { id: 'm', sens: 'etudiant', numero: 1, texte: 'x', le: new Date(), etat: 'envoye', lu: true, pieces: [{ id: 'p', type: 'photo', octets: 1, blob: new Blob(['a']) }] }] });

describe('mémoire de session', () => {
  it('quitter la conversation vide le dossier, le message en cours et les fichiers en mémoire', () => {
    const s = TestBed.inject(SessionEtudiantStore);
    const d = dossier();
    s.dossier.set(d);
    s.messageEnCours.set('brouillon');
    s.quitterConversation();
    expect(s.dossier()).toBeNull();
    expect(s.messageEnCours()).toBe('');
    expect(d.messages[0].pieces[0].blob).toBeUndefined();
  });
  it('verrouiller l’espace référent vide dossiers, réponse et code de secours', () => {
    const s = TestBed.inject(SessionReferentStore);
    s.deverrouille.set(true); s.dossiers.set([dossier()]); s.reponse.set('texte'); s.codeSecoursAffiche.set('ABC123'); s.restauration.set('ABC123');
    s.verrouiller();
    expect(s.deverrouille()).toBe(false);
    expect(s.dossiers()).toEqual([]);
    expect(s.reponse()).toBe('');
    expect(s.codeSecoursAffiche()).toBeNull();
    expect(s.restauration()).toBeNull();
  });
});
