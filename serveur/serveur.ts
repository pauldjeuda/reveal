/**
 * Serveur de Reveal. Il range des données déjà chiffrées et ne peut pas les lire.
 * Aucune dépendance : modules de Node uniquement.
 */
import { createHash, randomBytes } from 'node:crypto';
import { createReadStream, createWriteStream, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { rename, rm } from 'node:fs/promises';
import { type IncomingMessage, type Server, type ServerResponse, createServer } from 'node:http';
import { join } from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { Base } from './base.ts';
import { empreinte, fermer, messageConnexion, ouvrir, signatureValide } from './cles.ts';
import { Limite } from './limites.ts';

export interface Reglages {
  /** Dossier des données : base, fichiers, sauvegardes. */
  donnees: string;
  /** Deux clés de 32 octets, gardées hors de la base. */
  poivre: Buffer;
  cleCasier: Buffer;
  /** Clés publiques de l'administrateur, en base64url. */
  adminConnexion: string;
  cleAnnuaire: string;
  origines: string[];
}
interface Appel { req: IncomingMessage; res: ServerResponse; adresse: string; params: string[]; corps: any; sujet: string; url: URL }
interface Dossier { id: string; referent: string; enveloppe: Uint8Array; casier: Uint8Array; lus: number; clos: number | null; activite: number }
interface Message { n: number; sens: 'E' | 'R'; id: string; corps: Uint8Array; le: number }
interface Referent { id: string; etat: string; cle: Uint8Array | null; connexion: Uint8Array | null; activation_expire: number | null }

const HEURE = 3_600_000;
const JOUR = 24 * HEURE;
const FICHIER_MAX = 25_100_000;
const JSON_MAX = 1_000_000;
const MESSAGE_MAX = 40_000;
const ID = /^[0-9a-f]{32}$/;

class Refus extends Error {
  readonly statut: number;
  constructor(statut: number, code: string) { super(code); this.statut = statut; }
}
const exiger = (condition: unknown, code = 'DEMANDE_INVALIDE', statut = 400): void => { if (!condition) throw new Refus(statut, code); };
const sha256 = (t: string) => createHash('sha256').update(t).digest();
const b64 = (o: Uint8Array) => Buffer.from(o).toString('base64url');
/** Octets reçus en base64url, avec une taille exacte ou maximale. */
const octets = (t: unknown, exacte: number, max = exacte): Buffer => {
  exiger(typeof t === 'string');
  const o = Buffer.from(t as string, 'base64url');
  exiger(o.length >= exacte && o.length <= max);
  return o;
};

export class Reveal {
  readonly http: Server;
  readonly base: Base;
  private readonly r: Reglages;
  private readonly dossierFichiers: string;
  private readonly defis = new Map<string, number>();
  private readonly revisions = new Map<string, number>();
  private readonly demarrage = randomBytes(6).toString('hex');
  private readonly minuterie: NodeJS.Timeout;

  /** Un campus entier peut partager une seule adresse : les limites par adresse restent larges, la limite globale protège les codes. */
  private readonly codesFaux = new Limite(40, HEURE);
  private readonly codesFauxTotal = new Limite(300, HEURE);
  private readonly activationsFausses = new Limite(10, HEURE);
  private readonly depots = new Limite(60, HEURE);
  private readonly octetsRecus = new Limite(500_000_000, HEURE);
  private readonly demandes = new Limite(1200, 60_000);

  private readonly routes: [string, RegExp, 'referent' | 'admin' | null, (a: Appel) => unknown][] = [
    ['GET', /^\/sante$/, null, () => ({ etat: 'ok' })],
    ['GET', /^\/annuaire$/, null, () => this.annuaire()],
    ['PUT', /^\/annuaire$/, 'admin', (a) => this.publier(a)],
    ['POST', /^\/connexion\/defi$/, null, () => this.defi()],
    ['POST', /^\/connexion$/, null, (a) => this.connecter(a)],
    ['DELETE', /^\/connexion$/, null, (a) => { this.base.ecrire('DELETE FROM sessions WHERE jeton = ?', sha256(jetonDe(a.req))); }],

    ['PUT', /^\/fichiers\/([0-9a-f]{32})$/, null, (a) => this.recevoirFichier(a)],
    ['GET', /^\/fichiers\/([0-9a-f]{32})$/, 'referent', (a) => this.envoyerFichier(a)],
    ['POST', /^\/dossiers$/, null, (a) => this.deposer(a)],
    ['POST', /^\/dossiers\/ouvrir$/, null, (a) => this.ouvrirDossier(a)],
    ['POST', /^\/dossiers\/repondre$/, null, (a) => this.repondreEtudiant(a)],

    ['POST', /^\/activation$/, null, (a) => this.activer(a)],
    ['GET', /^\/referent\/dossiers$/, 'referent', (a) => this.listeDossiers(a)],
    ['GET', /^\/referent\/dossiers\/([0-9a-f]{32})$/, 'referent', (a) => this.unDossier(a)],
    ['POST', /^\/referent\/dossiers\/([0-9a-f]{32})\/messages$/, 'referent', (a) => this.repondreReferent(a)],
    ['POST', /^\/referent\/dossiers\/([0-9a-f]{32})\/lus$/, 'referent', (a) => this.marquerLus(a)],
    ['POST', /^\/referent\/dossiers\/([0-9a-f]{32})\/etat$/, 'referent', (a) => this.changerEtat(a)],

    ['GET', /^\/admin\/referents$/, 'admin', () => this.listeReferents()],
    ['POST', /^\/admin\/activations$/, 'admin', (a) => this.creerActivation(a)],
  ];

  constructor(r: Reglages) {
    this.r = r;
    this.dossierFichiers = join(r.donnees, 'fichiers');
    mkdirSync(this.dossierFichiers, { recursive: true });
    mkdirSync(join(r.donnees, 'sauvegardes'), { recursive: true });
    this.base = new Base(join(r.donnees, 'reveal.db'));
    this.http = createServer({ requestTimeout: 15 * 60_000, headersTimeout: 20_000 }, (req, res) => this.traiter(req, res));
    this.entretenir();
    this.minuterie = setInterval(() => this.entretenir(), HEURE);
    this.minuterie.unref();
  }

  async arreter(): Promise<void> {
    clearInterval(this.minuterie);
    this.http.closeAllConnections();
    await new Promise((fini) => this.http.close(fini));
    this.base.fermer();
  }

  // ---------- Réception des demandes ----------

  private async traiter(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const origine = req.headers.origin;
    if (origine && this.r.origines.includes(origine)) {
      res.setHeader('Access-Control-Allow-Origin', origine);
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    try {
      if (req.method === 'OPTIONS') {
        res.writeHead(204, { 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400' }).end();
        return;
      }
      const adresse = adresseDe(req);
      exiger(!this.demandes.atteinte(adresse), 'TROP_ESSAIS', 429);
      this.demandes.compter(adresse);
      const url = new URL(req.url!, 'http://reveal');
      for (const [methode, motif, role, action] of this.routes) {
        if (methode !== req.method) continue;
        const trouve = motif.exec(url.pathname);
        if (!trouve) continue;
        const sujet = role ? this.session(req, role) : '';
        const corps = methode !== 'GET' && req.headers['content-type']?.startsWith('application/json') ? await lireJson(req) : {};
        const reponse = await action({ req, res, adresse, params: trouve.slice(1), corps, sujet, url });
        if (res.headersSent) return;
        if (reponse === undefined) res.writeHead(204).end();
        else res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(reponse));
        return;
      }
      throw new Refus(404, 'ADRESSE_INCONNUE');
    } catch (e) {
      if (!(e instanceof Refus)) console.error(new Date().toISOString(), e);
      if (res.headersSent) { res.destroy(); return; }
      const [statut, code] = e instanceof Refus ? [e.statut, e.message] : [500, 'ERREUR_SERVEUR'];
      res.writeHead(statut, { 'Content-Type': 'application/json', Connection: 'close' }).end(JSON.stringify({ erreur: code }));
    }
  }

  // ---------- Connexion du référent et de l'administrateur ----------

  private defi(): { defi: string } {
    if (this.defis.size > 10_000) throw new Refus(429, 'TROP_ESSAIS');
    const defi = randomBytes(32).toString('base64url');
    this.defis.set(defi, Date.now() + 60_000);
    return { defi };
  }

  /** Le téléphone signe un défi tiré au hasard : il prouve qu'il a la clé privée sans jamais l'envoyer. */
  private connecter({ corps }: Appel): { jeton: string; role: string; id: string } {
    const { defi } = corps;
    const expire = this.defis.get(defi);
    this.defis.delete(defi);
    exiger(expire && expire > Date.now(), 'SESSION', 401);
    const cle = octets(corps.cle, 32);
    exiger(signatureValide(messageConnexion(defi), octets(corps.signature, 64), cle), 'SESSION', 401);
    let role = 'admin';
    let id = 'admin';
    if (b64(cle) !== this.r.adminConnexion) {
      const ref = this.base.lire<Referent>('SELECT * FROM referents WHERE connexion = ?', cle);
      exiger(ref, 'ESPACE_INCONNU', 404);
      exiger(ref!.etat !== 'desactive', 'DESACTIVE', 403);
      role = 'referent';
      id = ref!.id;
    }
    const jeton = randomBytes(32).toString('base64url');
    this.base.ecrire('INSERT INTO sessions VALUES (?, ?, ?, ?)', sha256(jeton), role, id, Date.now() + HEURE);
    return { jeton, role, id };
  }

  /** Renvoie l'identifiant de la personne connectée, et prolonge sa session. */
  private session(req: IncomingMessage, role: string): string {
    const jeton = sha256(jetonDe(req));
    const maintenant = Date.now();
    const s = this.base.lire<{ sujet: string; role: string; expire: number }>('SELECT * FROM sessions WHERE jeton = ? AND expire > ?', jeton, maintenant);
    exiger(s, 'SESSION', 401);
    exiger(s!.role === role, 'INTERDIT', 403);
    if (s!.expire - maintenant < HEURE / 2) this.base.ecrire('UPDATE sessions SET expire = ? WHERE jeton = ?', maintenant + HEURE, jeton);
    return s!.sujet;
  }

  // ---------- Annuaire ----------

  private courant(): { version: number; octets: Uint8Array; signature: Uint8Array } | undefined {
    return this.base.lire('SELECT * FROM annuaires ORDER BY version DESC LIMIT 1');
  }
  private annuaire(): { octets: string; signature: string } {
    const a = this.courant();
    exiger(a, 'AUCUN_ANNUAIRE', 404);
    return { octets: b64(a!.octets), signature: b64(a!.signature) };
  }

  /** N'accepte que la version suivante, signée par l'administrateur, avec des clés déjà reçues des référents. */
  private publier({ corps }: Appel): void {
    const contenu = octets(corps.octets, 2, JSON_MAX);
    const signature = octets(corps.signature, 64);
    exiger(signatureValide(contenu, signature, Buffer.from(this.r.cleAnnuaire, 'base64url')), 'SIGNATURE', 403);
    const a = JSON.parse(contenu.toString());
    this.base.transaction(() => {
      exiger(a.version === (this.courant()?.version ?? 0) + 1, 'CONFLIT', 409);
      const presents = new Set<string>();
      for (const e of a.etablissements) for (const c of e.campus) for (const r of c.referents) {
        exiger(ID.test(r.id) && !presents.has(r.id));
        presents.add(r.id);
        const connu = this.base.lire<Referent>('SELECT * FROM referents WHERE id = ?', r.id);
        if (!connu) {
          exiger(r.cle === null, 'CLE_DIFFERENTE', 409);
          this.base.ecrire("INSERT INTO referents (id, etat) VALUES (?, 'a_activer')", r.id);
        } else if (r.cle !== null) {
          exiger(connu.cle && b64(connu.cle) === r.cle && connu.etat !== 'desactive', 'CLE_DIFFERENTE', 409);
          this.base.ecrire("UPDATE referents SET etat = 'actif' WHERE id = ?", r.id);
        } else exiger(connu.etat === 'a_activer' || connu.etat === 'a_confirmer', 'CONFLIT', 409);
      }
      // Un référent retiré de l'annuaire perd son accès aussitôt.
      for (const { id } of this.base.tous<{ id: string }>("SELECT id FROM referents WHERE etat <> 'desactive'")) {
        if (presents.has(id)) continue;
        this.base.ecrire("UPDATE referents SET etat = 'desactive', activation = NULL, activation_expire = NULL WHERE id = ?", id);
        this.base.ecrire('DELETE FROM sessions WHERE sujet = ?', id);
      }
      this.base.ecrire('INSERT INTO annuaires VALUES (?, ?, ?, ?)', a.version, contenu, signature, Date.now());
      this.base.ecrire('DELETE FROM annuaires WHERE version <= ?', a.version - 20);
    });
  }

  private listeReferents(): unknown {
    return this.base.tous<Referent>("SELECT * FROM referents WHERE etat <> 'desactive'")
      .map(({ id, etat, cle, activation_expire }) => ({ id, etat, cle: cle && b64(cle), expire: activation_expire }));
  }

  private creerActivation({ corps }: Appel): { expire: number } {
    exiger(/^[0-9A-HJKMNP-TV-Z]{6}$/.test(corps.code));
    const expire = Date.now() + JOUR;
    const change = this.base.ecrire(
      "UPDATE referents SET etat = 'a_activer', cle = NULL, connexion = NULL, activation = ?, activation_expire = ? WHERE id = ? AND etat IN ('a_activer', 'a_confirmer')",
      empreinte(this.r.poivre, 'activation', corps.code), expire, corps.referent);
    exiger(change, 'CONFLIT', 409);
    return { expire };
  }

  private activer({ corps, adresse }: Appel): { id: string } {
    exiger(!this.activationsFausses.atteinte(adresse), 'TROP_ESSAIS', 429);
    exiger(typeof corps.code === 'string');
    const cle = octets(corps.cle, 32);
    const connexion = octets(corps.connexion, 32);
    const ref = this.base.lire<Referent>(
      "SELECT * FROM referents WHERE activation = ? AND activation_expire > ? AND etat = 'a_activer'", empreinte(this.r.poivre, 'activation', corps.code), Date.now());
    if (!ref) {
      this.activationsFausses.compter(adresse);
      throw new Refus(404, 'ACTIVATION');
    }
    this.base.ecrire("UPDATE referents SET etat = 'a_confirmer', cle = ?, connexion = ?, activation = NULL, activation_expire = NULL WHERE id = ?", cle, connexion, ref.id);
    return { id: ref.id };
  }

  // ---------- Étudiant ----------

  /** Déposer deux fois le même dossier ne crée jamais de doublon : l'étudiant peut réessayer après une coupure. */
  private deposer({ corps, adresse }: Appel): void {
    exiger(ID.test(corps.id) && /^[0-9a-f]{64}$/.test(corps.jeton));
    const enveloppe = octets(corps.enveloppe, 112);
    const casier = octets(corps.casier, 104);
    const jeton = empreinte(this.r.poivre, 'jeton', corps.jeton);
    const existant = this.base.lire<Dossier & { jeton: Uint8Array }>('SELECT * FROM dossiers WHERE id = ?', corps.id);
    if (existant) { exiger(jeton.equals(existant.jeton), 'CONFLIT', 409); return; }
    exiger(!this.depots.atteinte(adresse), 'TROP_ESSAIS', 429);
    this.base.transaction(() => {
      const ref = this.base.lire<Referent>("SELECT * FROM referents WHERE id = ? AND etat = 'actif'", corps.referent);
      exiger(ref, 'DESACTIVE', 409);
      exiger(!this.base.lire('SELECT 1 FROM dossiers WHERE jeton = ?', jeton), 'CODE_PRIS', 409);
      this.base.ecrire('INSERT INTO dossiers (id, referent, jeton, enveloppe, casier, activite) VALUES (?, ?, ?, ?, ?, ?)',
        corps.id, corps.referent, jeton, enveloppe, fermer(this.r.cleCasier, casier, corps.id), Date.now());
      this.ajouter(corps.id, 'E', corps.message, corps.fichiers);
    });
    this.depots.compter(adresse);
    this.signaler(corps.referent);
  }

  private parJeton({ corps, adresse }: Appel): Dossier {
    exiger(!this.codesFaux.atteinte(adresse) && !this.codesFauxTotal.atteinte(''), 'TROP_ESSAIS', 429);
    exiger(/^[0-9a-f]{64}$/.test(corps.jeton));
    const d = this.base.lire<Dossier>('SELECT * FROM dossiers WHERE jeton = ?', empreinte(this.r.poivre, 'jeton', corps.jeton));
    if (d) return d;
    this.codesFaux.compter(adresse);
    this.codesFauxTotal.compter('');
    throw new Refus(404, 'CODE_INCONNU');
  }

  /** L'étudiant reçoit les réponses. Ses propres messages ne lui sont pas renvoyés : il ne pourrait pas les ouvrir. */
  private ouvrirDossier(a: Appel): unknown {
    const { id, referent, casier, lus, clos } = this.parJeton(a);
    return { id, referent, lus, clos, casier: b64(ouvrir(this.r.cleCasier, casier, id)), messages: this.messages(id, 'R') };
  }

  private repondreEtudiant(a: Appel): void {
    const { id, referent } = this.parJeton(a);
    this.base.transaction(() => {
      exiger(this.base.lire("SELECT 1 FROM referents WHERE id = ? AND etat = 'actif'", referent), 'DESACTIVE', 409);
      this.ajouter(id, 'E', a.corps.message, a.corps.fichiers);
      this.base.ecrire('UPDATE dossiers SET clos = NULL, activite = ? WHERE id = ?', Date.now(), id);
    });
    this.signaler(referent);
  }

  /** Un message déjà reçu est ignoré. Un numéro déjà pris par un autre message est refusé : le téléphone recharge et réessaie. */
  private ajouter(dossier: string, sens: 'E' | 'R', m: any, fichiers: unknown = []): void {
    exiger(m && ID.test(m.id) && Number.isSafeInteger(m.n) && Array.isArray(fichiers) && fichiers.length <= 3 && fichiers.every((f) => ID.test(f)));
    const corps = octets(m.corps, 1000, MESSAGE_MAX);
    if (this.base.lire('SELECT 1 FROM messages WHERE id = ? AND dossier = ?', m.id, dossier)) return;
    const { dernier } = this.base.lire<{ dernier: number }>('SELECT coalesce(max(n), 0) AS dernier FROM messages WHERE dossier = ? AND sens = ?', dossier, sens)!;
    exiger(m.n === dernier + 1, 'CONFLIT', 409);
    this.base.ecrire('INSERT INTO messages VALUES (?, ?, ?, ?, ?, ?)', dossier, sens, m.n, m.id, corps, Date.now());
    for (const f of fichiers) {
      exiger(this.base.ecrire('UPDATE fichiers SET dossier = ? WHERE id = ? AND dossier IS NULL', dossier, f), 'FICHIER_ABSENT', 409);
    }
  }

  // ---------- Fichiers ----------

  private async recevoirFichier({ req, params: [id], adresse }: Appel): Promise<void> {
    if (this.base.lire('SELECT 1 FROM fichiers WHERE id = ?', id)) { req.resume(); return; }
    exiger(!this.octetsRecus.atteinte(adresse), 'TROP_ESSAIS', 429);
    const annonce = Number(req.headers['content-length']);
    exiger(annonce > 40 && annonce <= FICHIER_MAX, 'FICHIER_TROP_LOURD', 413);
    const provisoire = join(this.dossierFichiers, `${id}.${randomBytes(4).toString('hex')}.partiel`);
    let taille = 0;
    const compteur = new Transform({
      transform(morceau, _, suite) {
        taille += morceau.length;
        suite(taille > FICHIER_MAX ? new Refus(413, 'FICHIER_TROP_LOURD') : null, morceau);
      },
    });
    try {
      await pipeline(req, compteur, createWriteStream(provisoire, { flush: true }));
      exiger(taille === annonce);
      await rename(provisoire, join(this.dossierFichiers, id));
    } catch (e) {
      await rm(provisoire, { force: true });
      throw e instanceof Refus ? e : new Refus(400, 'ENVOI_INTERROMPU');
    }
    this.octetsRecus.compter(adresse, taille);
    this.base.ecrire('INSERT INTO fichiers (id, taille, le) VALUES (?, ?, ?) ON CONFLICT DO NOTHING', id, taille, Date.now());
  }

  private async envoyerFichier({ res, params: [id], sujet }: Appel): Promise<void> {
    const f = this.base.lire<{ taille: number }>('SELECT f.taille FROM fichiers f JOIN dossiers d ON d.id = f.dossier WHERE f.id = ? AND d.referent = ?', id, sujet);
    exiger(f, 'FICHIER_ABSENT', 404);
    res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': f!.taille });
    await pipeline(createReadStream(join(this.dossierFichiers, id)), res);
  }

  // ---------- Référent ----------

  private messages(dossier: string, avecCorps: 'E' | 'R' | 'tous' | null): unknown[] {
    return this.base.tous<Message>('SELECT * FROM messages WHERE dossier = ? ORDER BY le, rowid', dossier)
      .map(({ n, sens, le, corps }) => ({ n, sens, le, ...((avecCorps === 'tous' || avecCorps === sens) && { corps: b64(corps) }) }));
  }
  private signaler(referent: string): void { this.revisions.set(referent, (this.revisions.get(referent) ?? 0) + 1); }

  /** La liste n'est renvoyée que si elle a changé depuis la révision connue du téléphone. */
  private listeDossiers({ sujet, url }: Appel): unknown {
    const revision = `${this.demarrage}-${this.revisions.get(sujet) ?? 0}`;
    if (url.searchParams.get('revision') === revision) return { revision };
    const dossiers = this.base.tous<Dossier>('SELECT * FROM dossiers WHERE referent = ?', sujet)
      .map(({ id, enveloppe, lus, clos }) => ({ id, lus, clos, enveloppe: b64(enveloppe), messages: this.messages(id, clos ? null : 'E') }));
    return { revision, dossiers };
  }

  private leSien({ params: [id], sujet }: Appel): Dossier {
    const d = this.base.lire<Dossier>('SELECT * FROM dossiers WHERE id = ? AND referent = ?', id, sujet);
    exiger(d, 'DOSSIER_ABSENT', 404);
    return d!;
  }
  private unDossier(a: Appel): unknown {
    const { id, enveloppe, lus, clos } = this.leSien(a);
    return { id, lus, clos, enveloppe: b64(enveloppe), messages: this.messages(id, 'tous') };
  }
  private repondreReferent(a: Appel): void {
    const { id } = this.leSien(a);
    this.base.transaction(() => {
      this.ajouter(id, 'R', a.corps.message);
      this.base.ecrire('UPDATE dossiers SET clos = NULL, activite = ? WHERE id = ?', Date.now(), id);
    });
    this.signaler(a.sujet);
  }
  private marquerLus(a: Appel): void {
    const { id } = this.leSien(a);
    exiger(Number.isSafeInteger(a.corps.lus));
    this.base.ecrire("UPDATE dossiers SET lus = max(lus, min(?, (SELECT count(*) FROM messages WHERE dossier = ? AND sens = 'E'))) WHERE id = ?", a.corps.lus, id, id);
    this.signaler(a.sujet);
  }
  private changerEtat(a: Appel): void {
    const { id } = this.leSien(a);
    this.base.ecrire('UPDATE dossiers SET clos = ?, activite = ? WHERE id = ?', a.corps.clos ? Date.now() : null, Date.now(), id);
    this.signaler(a.sujet);
  }

  // ---------- Entretien, toutes les heures ----------

  /** Suppressions prévues : dossier clos depuis 90 jours, dossier sans activité depuis 12 mois. Puis une copie de la base par jour. */
  entretenir(maintenant = Date.now()): void {
    for (const l of [this.codesFaux, this.codesFauxTotal, this.activationsFausses, this.depots, this.octetsRecus, this.demandes]) l.nettoyer();
    for (const [defi, expire] of this.defis) if (expire <= maintenant) this.defis.delete(defi);

    const perimes = this.base.tous<{ id: string; referent: string }>('SELECT id, referent FROM dossiers WHERE clos < ? OR activite < ?', maintenant - 90 * JOUR, maintenant - 365 * JOUR);
    this.base.transaction(() => {
      for (const { id } of perimes) this.base.ecrire('DELETE FROM dossiers WHERE id = ?', id);
      this.base.ecrire('DELETE FROM fichiers WHERE dossier IS NULL AND le < ?', maintenant - 2 * HEURE);
      this.base.ecrire('DELETE FROM sessions WHERE expire < ?', maintenant);
      this.base.ecrire('UPDATE referents SET activation = NULL, activation_expire = NULL WHERE activation_expire < ?', maintenant);
    });
    perimes.forEach(({ referent }) => this.signaler(referent));

    const gardes = new Set(this.base.tous<{ id: string }>('SELECT id FROM fichiers').map(({ id }) => id));
    for (const nom of readdirSync(this.dossierFichiers)) {
      const chemin = join(this.dossierFichiers, nom);
      if (!gardes.has(nom) && statSync(chemin).mtimeMs < maintenant - 2 * HEURE) rmSync(chemin, { force: true });
    }

    const copies = join(this.r.donnees, 'sauvegardes');
    const copie = `reveal-${new Date(maintenant).toISOString().slice(0, 10)}.db`;
    const presentes = readdirSync(copies).filter((n) => n.startsWith('reveal-')).sort();
    if (!presentes.includes(copie)) {
      this.base.copier(join(copies, copie));
      presentes.slice(0, -6).forEach((n) => rmSync(join(copies, n)));
    }
  }
}

const jetonDe = (req: IncomingMessage): string => req.headers.authorization?.replace(/^Bearer /, '') ?? '';

/** Le serveur n'écoute que sur la machine : l'adresse réelle est donnée par le relais HTTPS installé à côté. */
const adresseDe = (req: IncomingMessage): string => String(req.headers['x-forwarded-for'] ?? req.socket.remoteAddress).split(',')[0].trim();

const lireJson = async (req: IncomingMessage): Promise<any> => {
  const morceaux: Buffer[] = [];
  let taille = 0;
  for await (const m of req) {
    taille += m.length;
    exiger(taille <= JSON_MAX * 1.5, 'TROP_LOURD', 413);
    morceaux.push(m);
  }
  try {
    const v = JSON.parse(Buffer.concat(morceaux).toString());
    if (v && typeof v === 'object') return v;
  } catch { /* refusé juste après */ }
  throw new Refus(400, 'DEMANDE_INVALIDE');
};
