import { Injectable, inject } from '@angular/core';
import { CLE_ANNUAIRE } from '../config';
import { Crypto } from './crypto';
import { Echec, Serveur } from './serveur';

/** `cle` est vide tant que l'administrateur n'a pas confirmé la personne. */
export interface Referent { id: string; role: 'titulaire' | 'suppléant'; nom: string; fonction: string; cle: string | null }
export interface Campus { id: string; nom: string; ville: string; referents: Referent[] }
export interface Etablissement { id: string; nom: string; sigle: string; ecoute: string; campus: Campus[] }
export interface ListeSignee { version: number; expire: number; etablissements: Etablissement[] }

/** Un campus reçoit des signalements quand ses deux référents sont confirmés : l'étudiant garde toujours un autre choix. */
export const estOuvert = (c: Campus): boolean => c.referents.length === 2 && c.referents.every((r) => r.cle);

const VERSION_VUE = 'reveal.liste';

@Injectable({ providedIn: 'root' })
export class Annuaire {
  private readonly serveur = inject(Serveur);
  private readonly crypto = inject(Crypto);

  /** Contrôle la signature de l'administrateur, puis la version et la date. Une liste plus ancienne que la dernière vue est refusée. */
  async charger(accepterPerimee = false): Promise<ListeSignee> {
    const { octets, signature } = await this.serveur.annuaire();
    if (!(await this.crypto.appel('signatureValide', octets, signature, CLE_ANNUAIRE).catch(() => false))) throw new Echec('ANNUAIRE_REFUSE');
    const liste: ListeSignee = JSON.parse(new TextDecoder().decode(octets));
    if (liste.version < Number(localStorage.getItem(VERSION_VUE)) || (liste.expire < Date.now() && !accepterPerimee)) throw new Echec('ANNUAIRE_REFUSE');
    this.retenir(liste.version);
    return liste;
  }
  retenir(version: number): void { localStorage.setItem(VERSION_VUE, `${version}`); }
}
