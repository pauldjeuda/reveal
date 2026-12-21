import { TestBed } from '@angular/core/testing';
import { lastValueFrom } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { fournisseursServices } from '../fournisseurs';
import { Brouillon } from '../modeles/dossier';
import { CodeInconnu, ServiceIndisponible } from '../services/erreurs';
import { DossiersService } from '../services/dossiers.service';
import { EspaceReferentService } from '../services/referent.service';
import { PhraseIncorrecte } from '../services/erreurs';
import { DEMO } from './donnees';

describe('services fictifs', () => {
  let dossiers: DossiersService;
  let espace: EspaceReferentService;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: fournisseursServices() });
    dossiers = TestBed.inject(DossiersService);
    espace = TestBed.inject(EspaceReferentService);
  });
  const brouillon = (texte: string, idDepot: string, code: string): Brouillon => ({ texte, pieces: [], garderAcces: false, idDepot, code, referentId: 'T1' });

  it('#echec échoue une fois, puis réussit sans créer deux dossiers', async () => {
    const b = brouillon('Un récit assez long #echec', 'depot-1', 'ZZ9ZZ9');
    await expect(lastValueFrom(dossiers.deposer(b))).rejects.toBeInstanceOf(ServiceIndisponible);
    await lastValueFrom(dossiers.deposer(b));
    await lastValueFrom(dossiers.deposer(b)); // un envoi répété avec le même identifiant ne crée rien de plus
    const liste = await espace.lister();
    expect(liste.filter((d) => d.court === 'ZZ9Z')).toHaveLength(1);
  }, 15000);

  it('ouvre le dossier de démonstration avec son code, et refuse un code inconnu sans rien révéler', async () => {
    const d = await dossiers.ouvrir(DEMO.court.reprise);
    expect(d.messages.length).toBeGreaterThan(2);
    await expect(dossiers.ouvrir('ZZZZZZ')).rejects.toBeInstanceOf(CodeInconnu);
  });

  it('déverrouille avec la phrase de démonstration et refuse les autres', async () => {
    await expect(espace.deverrouiller('une autre phrase')).rejects.toBeInstanceOf(PhraseIncorrecte);
    await espace.deverrouiller(DEMO.phrase);
  });

  it('un dossier ouvert par le référent passe « En cours » et ses messages deviennent lus', async () => {
    const ouvert = await espace.ouvrir('d-a41f');
    expect(ouvert.statut).toBe('en_cours');
    expect(ouvert.messages.every((m) => m.sens !== 'etudiant' || m.lu)).toBe(true);
  });

  it('écrire dans un dossier clos le rouvre', async () => {
    const d = await dossiers.ouvrir(DEMO.court.clos);
    expect(d.statut).toBe('clos');
    await dossiers.envoyer(d.id, 'Je reviens vers vous.', []);
    expect((await dossiers.actualiser(d.id)).statut).toBe('en_cours');
  });
});
