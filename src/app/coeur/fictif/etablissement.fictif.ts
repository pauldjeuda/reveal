import { Injectable } from '@angular/core';
import { ContactUrgence, Etablissement } from '../modeles/etablissement';
import { Referent } from '../modeles/referent';
import { QrInvalide } from '../services/erreurs';
import { EtablissementService } from '../services/etablissement.service';

type Brut = Record<string, unknown>;
const estObjet = (x: unknown): x is Brut => typeof x === 'object' && x !== null && !Array.isArray(x);
const chaine = (x: unknown, max = 120): x is string => typeof x === 'string' && x.length > 0 && x.length <= max;

function lireReferent(x: unknown, role: Referent['role']): Referent {
  if (!estObjet(x) || !chaine(x['id']) || !chaine(x['nom']) || !chaine(x['cle'], 400)) throw new QrInvalide();
  const fonction = x['fonction'];
  return { id: x['id'], role, nom: x['nom'], fonction: chaine(fonction) ? fonction : '', empreinte: x['cle'] };
}

/** Lecture du QR code de l'affiche : on valide la forme et on refuse tout le reste. */
@Injectable()
export class EtablissementFictif extends EtablissementService {
  lireQr(contenu: string): Etablissement {
    let brut: unknown;
    try {
      brut = JSON.parse(contenu);
    } catch {
      throw new QrInvalide();
    }
    if (!estObjet(brut) || brut['v'] !== 1 || !chaine(brut['url'], 300) || !chaine(brut['etab']) || !chaine(brut['nom'])) throw new QrInvalide();
    const referents = [lireReferent(brut['titulaire'], 'titulaire')];
    if (brut['suppleant'] !== undefined) referents.push(lireReferent(brut['suppleant'], 'suppleant'));
    const contacts: ContactUrgence[] = [];
    if (Array.isArray(brut['contacts'])) {
      for (const c of brut['contacts'].slice(0, 6)) {
        if (!estObjet(c) || !chaine(c['libelle'])) throw new QrInvalide();
        contacts.push({ libelle: c['libelle'], numero: chaine(c['numero'], 30) ? c['numero'] : null });
      }
    }
    return { id: brut['etab'], nom: brut['nom'], referents, contacts };
  }
}
