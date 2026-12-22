/** Banc d'essai : un vrai serveur Reveal sur un dossier temporaire, et des clients minimaux pour l'attaquer. */
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import s from 'libsodium-wrappers-sumo';
import { clePublique, nouveauSecours } from '../serveur/cles.ts';
import { Reveal } from '../serveur/serveur.ts';
import { identifiant, tirerCode } from '../src/app/coeur/constantes.ts';
import * as p from '../src/app/coeur/protocole.ts';

await s.ready;
export const b = s.to_base64;

export const demarrer = async (port = 0, secoursAdmin = nouveauSecours(), origines: string[] = []) => {
  const donnees = mkdtempSync(join(tmpdir(), 'reveal-'));
  const reveal = new Reveal({
    donnees, poivre: randomBytes(32), cleCasier: randomBytes(32), origines,
    adminConnexion: clePublique(secoursAdmin, 'connexion'), cleAnnuaire: clePublique(secoursAdmin, 'annuaire'),
  });
  await new Promise<void>((oui) => reveal.http.listen(port, '127.0.0.1', oui));
  const adresse = `http://127.0.0.1:${(reveal.http.address() as AddressInfo).port}`;
  return { reveal, adresse, donnees, secoursAdmin, fermer: async () => { await reveal.arreter(); rmSync(donnees, { recursive: true, force: true }); } };
};
export type Banc = Awaited<ReturnType<typeof demarrer>>;

export class Client {
  jeton = '';
  ip = `10.${randomBytes(3).join('.')}`;
  readonly adresse: string;
  constructor(adresse: string) { this.adresse = adresse; }

  async brut(methode: string, chemin: string, corps?: BodyInit, entetes: Record<string, string> = {}): Promise<Response> {
    return fetch(this.adresse + chemin, { method: methode, body: corps, headers: { 'X-Forwarded-For': this.ip, ...(this.jeton && { Authorization: `Bearer ${this.jeton}` }), ...entetes } });
  }
  /** Renvoie le corps de la réponse, ou le code d'erreur. */
  async json(methode: string, chemin: string, corps?: unknown): Promise<any> {
    const r = await this.brut(methode, chemin, corps === undefined ? undefined : JSON.stringify(corps), { 'Content-Type': 'application/json' });
    const t = await r.text();
    return r.ok ? (t ? JSON.parse(t) : undefined) : JSON.parse(t).erreur;
  }
  async connecter(cles: p.Cles): Promise<any> {
    const { defi } = await this.json('POST', '/connexion/defi', {});
    const r = await this.json('POST', '/connexion', { cle: b(cles.connexion.publicKey), defi, signature: b(p.signerDefi(defi, cles.connexion)) });
    if (r.jeton) this.jeton = r.jeton;
    return r;
  }
}

export class Admin extends Client {
  version = 0;
  etablissements: any[] = [];
  cles!: p.Cles;
  async publier(version = this.version + 1, signataire = this.cles): Promise<any> {
    const octets = s.from_string(JSON.stringify({ version, expire: Date.now() + 1e9, etablissements: this.etablissements }));
    const r = await this.json('PUT', '/annuaire', { octets: b(octets), signature: b(p.signerAnnuaire(octets, signataire.annuaire)) });
    if (r === undefined) this.version = version;
    return r;
  }
}

/** Un campus ouvert, avec deux référents activés et confirmés. */
export const campusOuvert = async (banc: Banc) => {
  const admin = new Admin(banc.adresse);
  admin.cles = p.clesDuSecours(banc.secoursAdmin);
  await admin.connecter(admin.cles);
  const refs = [0, 1].map(() => ({ client: new Client(banc.adresse), cles: p.clesDuSecours(p.nouveauSecours()), fiche: { id: identifiant(), role: 'titulaire', nom: 'X', fonction: '', cle: null as string | null } }));
  admin.etablissements = [{ id: identifiant(), nom: 'E', sigle: 'E', ecoute: '', campus: [{ id: identifiant(), nom: 'C', ville: 'V', referents: refs.map((r) => r.fiche) }] }];
  await admin.publier();
  for (const r of refs) {
    const code = tirerCode(6);
    await admin.json('POST', '/admin/activations', { referent: r.fiche.id, code });
    await r.client.json('POST', '/activation', { code, cle: b(r.cles.boite.publicKey), connexion: b(r.cles.connexion.publicKey) });
    r.fiche.cle = b(r.cles.boite.publicKey);
    await admin.publier();
    await r.client.connecter(r.cles);
  }
  return { admin, refs };
};

export const dossier = (referent: { fiche: { id: string }; cles: p.Cles }, code = tirerCode(6), texte = 'SECRET-DU-SIGNALEMENT') => {
  const id = identifiant();
  const { k, ...boites } = p.nouveauDossier(code, referent.cles.boite.publicKey);
  const corps = p.ecrireEtudiant(id, k, 1, { texte, pieces: [] }, referent.cles.boite.publicKey);
  return { code, k, depot: { id, referent: referent.fiche.id, jeton: boites.jeton, enveloppe: b(boites.enveloppe), casier: b(boites.casier), message: { id: identifiant(), n: 1, corps: b(corps) }, fichiers: [] as string[] } };
};
