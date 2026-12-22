import { Injectable, inject } from '@angular/core';
import { VALIDITE_ANNUAIRE_MS, VERSION_ANNUAIRE_MIN } from './annuaire';
import { enBase64 } from './constantes';
import { Crypto } from './crypto';
import { ECOLES_DEMO, GRAINE_ANNUAIRE_DEMO, REFERENTS_DEMO, type ReferentDemo } from './demo';
import type { Chiffre } from './protocole';
import { type Annuaire, type Depot, type DossierChiffre, Echec, type Fichier, Serveur } from './serveur';

type Ligne = Omit<ReferentDemo, 'secours'> & { cle?: string; verifie: boolean; actif: boolean };
type LigneDossier = DossierChiffre & { jeton: ArrayBuffer };

const HEURE = 3_600_000;
const attendre = <T>(r: IDBRequest<T>) => new Promise<T>((oui, non) => { r.onsuccess = () => oui(r.result); r.onerror = () => non(r.error); });
const finir = (t: IDBTransaction) => new Promise<void>((oui, non) => { t.oncomplete = () => oui(); t.onabort = () => non(t.error); });
/** Le serveur ne garde qu'une empreinte du jeton. */
const empreinteJeton = (jeton: string) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(jeton));

/** Joue le serveur dans le téléphone, avec les mêmes données chiffrées que le vrai. */
@Injectable()
export class ServeurSimule extends Serveur {
  private readonly crypto = inject(Crypto);
  private readonly base = this.ouvrirBase();
  private essaisFaux: number[] = [];

  private async ouvrirBase(): Promise<IDBDatabase> {
    const lignes: Ligne[] = await Promise.all(REFERENTS_DEMO.map(async ({ secours, ...r }) => ({
      ...r, actif: true, verifie: !!secours,
      ...(secours && { cle: enBase64((await this.crypto.appel('clesDuSecours', secours)).publicKey) }),
    })));
    const demande = indexedDB.open('reveal-serveur-simule', 1);
    demande.onupgradeneeded = () => {
      const dossiers = demande.result.createObjectStore('dossiers', { keyPath: 'id' });
      dossiers.createIndex('jeton', 'jeton', { unique: true });
      dossiers.createIndex('referent', 'referent');
      demande.result.createObjectStore('fichiers');
      const referents = demande.result.createObjectStore('referents', { keyPath: 'id' });
      referents.createIndex('cle', 'cle', { unique: true });
      referents.createIndex('activation', 'activation');
      lignes.forEach((l) => referents.add(l));
    };
    return attendre(demande);
  }

  private async transaction(magasins: string[], mode: IDBTransactionMode = 'readwrite'): Promise<IDBTransaction> {
    if (!navigator.onLine) throw new Echec('RESEAU');
    return (await this.base).transaction(magasins, mode);
  }
  private async modifier<T>(magasin: string, id: string, f: (l: T) => void): Promise<void> {
    const t = await this.transaction([magasin]);
    const m = t.objectStore(magasin);
    const ligne = await attendre<T>(m.get(id));
    f(ligne);
    m.put(ligne);
    return finir(t);
  }

  async annuaire() {
    const t = await this.transaction(['referents'], 'readonly');
    const lignes = new Map((await attendre<Ligne[]>(t.objectStore('referents').getAll())).map((l) => [l.id, l]));
    const annuaire: Annuaire = {
      version: VERSION_ANNUAIRE_MIN,
      expire: Date.now() + VALIDITE_ANNUAIRE_MS,
      ecoles: ECOLES_DEMO
        .map((e) => ({ ...e, referents: e.referents.map((id) => lignes.get(id)!) }))
        .filter((e) => e.referents.every((r) => r.verifie && r.actif))
        .map((e) => ({ ...e, referents: e.referents.map(({ id, role, nom, fonction, cle }) => ({ id, role, nom, fonction, cle: cle! })) })),
    };
    const octets = new TextEncoder().encode(JSON.stringify(annuaire));
    return { octets, signature: await this.crypto.appel('signer', octets, GRAINE_ANNUAIRE_DEMO) };
  }

  async deposer({ message, jeton, ...depot }: Depot, fichiers: Fichier[]) {
    const ligne: LigneDossier = {
      ...depot, jeton: await empreinteJeton(jeton), lus: 0, clos: null, messages: [{ ...message, le: Date.now() }],
    };
    const t = await this.transaction(['dossiers', 'fichiers']);
    const dossiers = t.objectStore('dossiers');
    if (await attendre(dossiers.getKey(depot.id))) return;
    await attendre(dossiers.add(ligne)).catch(() => { throw new Echec('CODE_PRIS'); });
    fichiers.forEach((f) => t.objectStore('fichiers').put(f.corps, f.id));
    return finir(t);
  }

  async ouvrir(jeton: string): Promise<DossierChiffre> {
    const maintenant = Date.now();
    this.essaisFaux = this.essaisFaux.filter((e) => maintenant - e < HEURE);
    if (this.essaisFaux.length >= 20) throw new Echec('TROP_ESSAIS');
    const cle = await empreinteJeton(jeton);
    const t = await this.transaction(['dossiers'], 'readonly');
    const ligne = await attendre<LigneDossier | undefined>(t.objectStore('dossiers').index('jeton').get(cle));
    if (ligne) return ligne;
    this.essaisFaux.push(maintenant);
    throw new Echec('CODE_INCONNU');
  }

  async envoyer(dossier: string, message: Chiffre, fichiers: Fichier[]) {
    const t = await this.transaction(['dossiers', 'fichiers']);
    fichiers.forEach((f) => t.objectStore('fichiers').put(f.corps, f.id));
    const dossiers = t.objectStore('dossiers');
    const ligne = await attendre<LigneDossier>(dossiers.get(dossier));
    ligne.messages.push({ ...message, le: Date.now() });
    if (message.sens === 'E') ligne.clos = null;
    dossiers.put(ligne);
    return finir(t);
  }

  async fichier(id: string) {
    return attendre<Uint8Array>((await this.transaction(['fichiers'], 'readonly')).objectStore('fichiers').get(id));
  }

  async activer(code: string, cle: Uint8Array) {
    const t = await this.transaction(['referents']);
    const referents = t.objectStore('referents');
    const ligne = await attendre<Ligne | undefined>(referents.index('activation').get(code));
    if (!ligne) throw new Echec('ACTIVATION');
    const { activation, ...reste } = ligne;
    referents.put({ ...reste, cle: enBase64(cle) });
    await finir(t);
    return ligne.id;
  }

  async referent(cle: Uint8Array) {
    const t = await this.transaction(['referents'], 'readonly');
    const ligne = await attendre<Ligne | undefined>(t.objectStore('referents').index('cle').get(enBase64(cle)));
    if (!ligne) throw new Echec('REFERENT_INCONNU');
    if (!ligne.actif) throw new Echec('DESACTIVE');
    return { id: ligne.id, verifie: ligne.verifie };
  }

  /** Ici, le serveur simulé joue aussi l'administrateur : il vérifie toujours. */
  async cleVerifiee(id: string) {
    await this.modifier<Ligne>('referents', id, (l) => { l.verifie = true; });
    return true;
  }

  async dossiers(referent: string) {
    const t = await this.transaction(['dossiers'], 'readonly');
    return attendre<DossierChiffre[]>(t.objectStore('dossiers').index('referent').getAll(referent));
  }
  marquerLus(dossier: string, lus: number) { return this.modifier<LigneDossier>('dossiers', dossier, (d) => { d.lus = lus; }); }
  clore(dossier: string) { return this.modifier<LigneDossier>('dossiers', dossier, (d) => { d.clos = Date.now(); }); }
}
