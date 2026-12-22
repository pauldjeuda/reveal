import { Injectable, inject } from '@angular/core';
import { ADRESSE } from '../config';
import { deBase64, enBase64 } from './constantes';
import { Crypto } from './crypto';
import type { Paire, Sens } from './protocole';

/** Ce qui part au serveur et en revient. Tout contenu est chiffré avant d'arriver ici. */
export interface MessageChiffre { id: string; n: number; corps: Uint8Array }
export interface MessageRecu { n: number; sens: Sens; le: number; corps: Uint8Array }
export interface DossierChiffre { id: string; enveloppe: Uint8Array; lus: number; clos: number | null; messages: MessageRecu[] }
export interface DossierEtudiant { id: string; referent: string; casier: Uint8Array; lus: number; clos: number | null; messages: MessageRecu[] }
export interface Depot { id: string; referent: string; jeton: string; enveloppe: Uint8Array; casier: Uint8Array }
export interface Fichier { id: string; corps: Uint8Array }
export interface Suivi { id: string; etat: 'a_activer' | 'a_confirmer' | 'actif'; cle: string | null; expire: number | null }

export type CodeEchec =
  | 'RESEAU' | 'ERREUR_SERVEUR' | 'SESSION' | 'TROP_ESSAIS' | 'CONFLIT'
  | 'AUCUN_ANNUAIRE' | 'ANNUAIRE_REFUSE'
  | 'CODE_INCONNU' | 'CODE_PRIS'
  | 'ACTIVATION' | 'ESPACE_INCONNU' | 'DESACTIVE' | 'CLE_DIFFERENTE';
export class Echec extends Error {
  constructor(readonly code: CodeEchec) { super(code); }
}

/** Uint8Array vers base64url à l'aller, champs binaires connus vers Uint8Array au retour. */
const ecrire = (_: string, v: unknown) => (v instanceof Uint8Array ? enBase64(v) : v);
const BINAIRES = new Set(['corps', 'enveloppe', 'casier', 'octets', 'signature']);
const lire = (cle: string, v: unknown) => (typeof v === 'string' && BINAIRES.has(cle) ? deBase64(v) : v);
const echecDe = (statut: number, texte: string): Echec => {
  try { return new Echec(statut >= 500 ? 'ERREUR_SERVEUR' : JSON.parse(texte).erreur); } catch { return new Echec('ERREUR_SERVEUR'); }
};

@Injectable({ providedIn: 'root' })
export class Serveur {
  private readonly crypto = inject(Crypto);
  private jeton = '';
  /** Gardée en mémoire tant que l'espace est ouvert, pour se reconnecter seul si la session expire. */
  private identite: Paire | null = null;

  // ---------- Pour tous ----------
  annuaire(): Promise<{ octets: Uint8Array; signature: Uint8Array }> { return this.demander('GET', '/annuaire'); }

  // ---------- Étudiant ----------
  deposer(depot: Depot, message: MessageChiffre, fichiers: string[]): Promise<void> { return this.demander('POST', '/dossiers', { ...depot, message, fichiers }); }
  ouvrir(jeton: string): Promise<DossierEtudiant> { return this.demander('POST', '/dossiers/ouvrir', { jeton }); }
  repondre(jeton: string, message: MessageChiffre, fichiers: string[]): Promise<void> { return this.demander('POST', '/dossiers/repondre', { jeton, message, fichiers }); }

  /** Seul XMLHttpRequest indique l'avancement d'un envoi. */
  televerser({ id, corps }: Fichier, avance: (octets: number) => void): Promise<void> {
    return new Promise((oui, non) => {
      const x = new XMLHttpRequest();
      x.open('PUT', `${ADRESSE}/fichiers/${id}`);
      x.setRequestHeader('Content-Type', 'application/octet-stream');
      x.upload.onprogress = (e) => avance(e.loaded);
      x.onload = () => (x.status < 300 ? oui() : non(echecDe(x.status, x.responseText)));
      x.onerror = () => non(new Echec('RESEAU'));
      x.send(corps as Uint8Array<ArrayBuffer>);
    });
  }

  // ---------- Référent et administrateur ----------
  /** Signe le défi du serveur, puis garde le jeton de session en mémoire. */
  async connecter(cles: Paire): Promise<{ role: 'referent' | 'admin'; id: string }> {
    this.identite = cles;
    const { defi } = await this.demander<{ defi: string }>('POST', '/connexion/defi');
    const signature = await this.crypto.appel('signerDefi', defi, cles);
    const { jeton, role, id } = await this.demander<{ jeton: string; role: 'referent' | 'admin'; id: string }>('POST', '/connexion', { cle: enBase64(cles.publicKey), defi, signature });
    this.jeton = jeton;
    return { role, id };
  }
  deconnecter(): void {
    if (this.jeton) this.demander('DELETE', '/connexion').catch(() => {});
    this.jeton = '';
    this.identite = null;
  }

  activer(code: string, cle: Uint8Array, connexion: Uint8Array): Promise<{ id: string }> { return this.demander('POST', '/activation', { code, cle: enBase64(cle), connexion }); }
  /** Sans `dossiers` si rien n'a changé depuis cette révision. */
  dossiers(revision: string): Promise<{ revision: string; dossiers?: DossierChiffre[] }> { return this.demander('GET', `/referent/dossiers?revision=${revision}`); }
  dossier(id: string): Promise<DossierChiffre> { return this.demander('GET', `/referent/dossiers/${id}`); }
  repondreReferent(id: string, message: MessageChiffre): Promise<void> { return this.demander('POST', `/referent/dossiers/${id}/messages`, { message }); }
  marquerLus(id: string, lus: number): Promise<void> { return this.demander('POST', `/referent/dossiers/${id}/lus`, { lus }); }
  changerEtat(id: string, clos: boolean): Promise<void> { return this.demander('POST', `/referent/dossiers/${id}/etat`, { clos }); }
  async fichier(id: string): Promise<Uint8Array> { return new Uint8Array(await (await this.appeler('GET', `/fichiers/${id}`)).arrayBuffer()); }

  referents(): Promise<Suivi[]> { return this.demander('GET', '/admin/referents'); }
  creerActivation(referent: string, code: string): Promise<{ expire: number }> { return this.demander('POST', '/admin/activations', { referent, code }); }
  publier(octets: Uint8Array, signature: Uint8Array): Promise<void> { return this.demander('PUT', '/annuaire', { octets, signature }); }

  private async demander<T>(methode: string, chemin: string, corps?: object): Promise<T> {
    const texte = await (await this.appeler(methode, chemin, corps)).text();
    return texte && JSON.parse(texte, lire);
  }

  private async appeler(methode: string, chemin: string, corps?: object): Promise<Response> {
    let r: Response;
    try {
      r = await fetch(ADRESSE + chemin, {
        method: methode,
        headers: { ...(this.jeton && { Authorization: `Bearer ${this.jeton}` }), ...(corps && { 'Content-Type': 'application/json' }) },
        body: corps && JSON.stringify(corps, ecrire),
        signal: AbortSignal.timeout(chemin.startsWith('/fichiers') ? 300_000 : 25_000),
      });
    } catch {
      throw new Echec('RESEAU');
    }
    if (r.ok) return r;
    const echec = echecDe(r.status, await r.text());
    if (echec.code !== 'SESSION' || !this.identite || chemin.startsWith('/connexion')) throw echec;
    await this.connecter(this.identite);
    return this.appeler(methode, chemin, corps);
  }
}
