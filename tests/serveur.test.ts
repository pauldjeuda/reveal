import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { identifiant, tirerCode } from '../src/app/coeur/constantes.ts';
import * as p from '../src/app/coeur/protocole.ts';
import { Client, type Banc, b, campusOuvert, demarrer, dossier } from './banc.ts';

const JOUR = 86_400_000;
const de = (t: string) => new Uint8Array(Buffer.from(t, 'base64url'));
let banc: Banc;
let admin: Awaited<ReturnType<typeof campusOuvert>>['admin'];
let refs: Awaited<ReturnType<typeof campusOuvert>>['refs'];
before(async () => { banc = await demarrer(); ({ admin, refs } = await campusOuvert(banc)); });
after(() => banc.fermer());
const etudiant = () => new Client(banc.adresse);

test('échange complet : dépôt, lecture, réponse, retour avec le code', async () => {
  const { code, depot } = dossier(refs[0]);
  assert.equal(await etudiant().json('POST', '/dossiers', depot), undefined);

  const { dossiers } = await refs[0].client.json('GET', '/referent/dossiers?revision=');
  const d = dossiers.find((x: any) => x.id === depot.id);
  const lu = p.lireDossier(d.id, de(d.enveloppe), d.messages.map((m: any) => ({ ...m, corps: de(m.corps) })), refs[0].cles.boite);
  assert.equal(lu.contenus[0]?.texte, 'SECRET-DU-SIGNALEMENT');

  const corps = p.ecrireReferent(d.id, lu.k, 1, { texte: 'Merci.', pieces: [] });
  assert.equal(await refs[0].client.json('POST', `/referent/dossiers/${d.id}/messages`, { message: { id: identifiant(), n: 1, corps: b(corps) } }), undefined);
  assert.equal(await refs[0].client.json('POST', `/referent/dossiers/${d.id}/lus`, { lus: 99 }), undefined);

  const { casier, jeton } = p.cleDuCode(code);
  const vue = await etudiant().json('POST', '/dossiers/ouvrir', { jeton });
  assert.equal(vue.lus, 1, 'le nombre de messages lus ne dépasse jamais le nombre reçu');
  const k = p.ouvrirCasier(de(vue.casier), casier);
  const [e, r] = vue.messages;
  assert.equal(e.corps, undefined, 'le signalement n’est pas renvoyé à celui qui a le code');
  assert.equal(vue.enveloppe, undefined);
  assert.equal(p.lire(vue.id, k, [{ ...r, corps: de(r.corps) }])[0]?.texte, 'Merci.');
});

test('envoyer deux fois ne crée pas de doublon ; un numéro déjà pris est refusé', async () => {
  const { depot, k } = dossier(refs[0]);
  const c = etudiant();
  await c.json('POST', '/dossiers', depot);
  assert.equal(await c.json('POST', '/dossiers', depot), undefined);
  const message = (id: string, n: number) => ({ id, n, corps: b(p.ecrireEtudiant(depot.id, k, n, { texte: 'suite', pieces: [] }, refs[0].cles.boite.publicKey)) });
  const id = identifiant();
  assert.equal(await c.json('POST', '/dossiers/repondre', { jeton: depot.jeton, message: message(id, 2), fichiers: [] }), undefined);
  assert.equal(await c.json('POST', '/dossiers/repondre', { jeton: depot.jeton, message: message(id, 2), fichiers: [] }), undefined);
  assert.equal(await c.json('POST', '/dossiers/repondre', { jeton: depot.jeton, message: message(identifiant(), 2), fichiers: [] }), 'CONFLIT');
  assert.equal((await c.json('POST', '/dossiers/ouvrir', { jeton: depot.jeton })).messages.length, 2);
});

test('un code déjà utilisé est refusé', async () => {
  const premier = dossier(refs[0]);
  await etudiant().json('POST', '/dossiers', premier.depot);
  assert.equal(await etudiant().json('POST', '/dossiers', dossier(refs[1], premier.code).depot), 'CODE_PRIS');
});

test('un référent ne voit, ne modifie et ne télécharge rien des dossiers de l’autre', async () => {
  const c = etudiant();
  const f = identifiant();
  const { depot } = dossier(refs[0]);
  await c.brut('PUT', `/fichiers/${f}`, randomBytes(5000));
  depot.fichiers = [f];
  await c.json('POST', '/dossiers', depot);
  const intrus = refs[1].client;
  assert.ok(!(await intrus.json('GET', '/referent/dossiers?revision=')).dossiers.some((d: any) => d.id === depot.id));
  assert.equal(await intrus.json('GET', `/referent/dossiers/${depot.id}`), 'DOSSIER_ABSENT');
  assert.equal(await intrus.json('POST', `/referent/dossiers/${depot.id}/etat`, { clos: true }), 'DOSSIER_ABSENT');
  assert.equal(await intrus.json('POST', `/referent/dossiers/${depot.id}/messages`, { message: { id: identifiant(), n: 1, corps: b(randomBytes(1100)) } }), 'DOSSIER_ABSENT');
  assert.equal(await intrus.json('GET', `/fichiers/${f}`), 'FICHIER_ABSENT');
  assert.equal((await refs[0].client.brut('GET', `/fichiers/${f}`)).headers.get('content-length'), '5000');
});

test('l’administrateur n’accède à aucun dossier ; un référent n’accède pas à l’administration ; un inconnu à rien', async () => {
  assert.equal(await admin.json('GET', '/referent/dossiers?revision='), 'INTERDIT');
  assert.equal(await refs[0].client.json('GET', '/admin/referents'), 'INTERDIT');
  assert.equal(await refs[0].client.json('POST', '/admin/activations', { referent: refs[1].fiche.id, code: 'AAAAAA' }), 'INTERDIT');
  for (const chemin of ['/referent/dossiers', '/admin/referents', `/fichiers/${identifiant()}`]) assert.equal(await etudiant().json('GET', chemin), 'SESSION');
});

test('connexion : défi réutilisé, inventé ou signé par une autre clé refusé', async () => {
  const c = etudiant();
  const { connexion } = refs[0].cles;
  const { defi } = await c.json('POST', '/connexion/defi', {});
  const bonne = { cle: b(connexion.publicKey), defi, signature: b(p.signerDefi(defi, connexion)) };
  assert.equal(await c.json('POST', '/connexion', { ...bonne, signature: b(p.signerDefi(defi, refs[1].cles.connexion)) }), 'SESSION');
  assert.equal(await c.json('POST', '/connexion', bonne), 'SESSION', 'un défi ne sert qu’une fois');
  assert.equal(await c.json('POST', '/connexion', { cle: b(connexion.publicKey), defi: 'invente', signature: b(p.signerDefi('invente', connexion)) }), 'SESSION');
  assert.equal(await c.connecter(p.clesDuSecours(p.nouveauSecours())), 'ESPACE_INCONNU');
});

test('annuaire : signature d’un autre, version sautée ou rejouée, clé échangée refusées', async () => {
  const v = admin.version;
  assert.equal(await admin.publier(v + 1, p.clesDuSecours(p.nouveauSecours())), 'SIGNATURE');
  assert.equal(await admin.publier(v), 'CONFLIT');
  assert.equal(await admin.publier(v + 2), 'CONFLIT');
  const bonne = refs[0].fiche.cle;
  refs[0].fiche.cle = refs[1].fiche.cle;
  assert.equal(await admin.publier(), 'CLE_DIFFERENTE');
  refs[0].fiche.cle = bonne;
  const { octets, signature } = await etudiant().json('GET', '/annuaire');
  assert.ok(p.signatureValide(de(octets), de(signature), b(admin.cles.annuaire.publicKey)));
  assert.equal(JSON.parse(Buffer.from(octets, 'base64url').toString()).version, v);
});

test('code d’activation : faux, usagé, puis bloqué après 10 essais', async () => {
  const fiche = { id: identifiant(), role: 'suppléant', nom: 'N', fonction: '', cle: null };
  admin.etablissements[0].campus.push({ id: identifiant(), nom: 'C2', ville: 'V', referents: [fiche] });
  assert.equal(await admin.publier(), undefined);
  const code = tirerCode(6);
  await admin.json('POST', '/admin/activations', { referent: fiche.id, code });
  const cles = () => { const c = p.clesDuSecours(p.nouveauSecours()); return { cle: b(c.boite.publicKey), connexion: b(c.connexion.publicKey) }; };
  assert.deepEqual(await etudiant().json('POST', '/activation', { code, ...cles() }), { id: fiche.id });
  assert.equal(await etudiant().json('POST', '/activation', { code, ...cles() }), 'ACTIVATION');
  const c = etudiant();
  for (let i = 0; i < 10; i++) assert.equal(await c.json('POST', '/activation', { code: tirerCode(6), ...cles() }), 'ACTIVATION');
  assert.equal(await c.json('POST', '/activation', { code: tirerCode(6), ...cles() }), 'TROP_ESSAIS');
  assert.equal(await admin.json('POST', '/admin/activations', { referent: refs[0].fiche.id, code }), 'CONFLIT', 'un référent confirmé ne peut pas être réactivé');
});

test('fichiers : trop lourd, interrompu, absent ou volé à un autre dossier refusés', async () => {
  const c = etudiant();
  assert.equal(await c.json('POST', '/dossiers', { ...dossier(refs[0]).depot, fichiers: [identifiant()] }), 'FICHIER_ABSENT');
  const f = identifiant();
  await c.brut('PUT', `/fichiers/${f}`, randomBytes(100));
  assert.equal(await c.json('POST', '/dossiers', { ...dossier(refs[0]).depot, fichiers: [f] }), undefined);
  assert.equal(await c.json('POST', '/dossiers', { ...dossier(refs[1]).depot, fichiers: [f] }), 'FICHIER_ABSENT');
  assert.equal((await c.brut('PUT', `/fichiers/${identifiant()}`, Buffer.alloc(25_100_001)).catch(() => ({ status: 413 }))).status, 413);
  assert.equal((await c.brut('PUT', '/fichiers/..%2F..%2Fsecret', randomBytes(100))).status, 404);
  assert.ok(!readdirSync(join(banc.donnees, 'fichiers')).some((n) => n.endsWith('.partiel')));
});

test('demandes mal formées : refusées sans erreur interne', async () => {
  const { depot } = dossier(refs[0]);
  for (const mauvais of [{}, { ...depot, id: '../x' }, { ...depot, jeton: 5 }, { ...depot, enveloppe: 'AAAA' }, { ...depot, message: null }, { ...depot, message: { ...depot.message, n: 1.5 } }, { ...depot, fichiers: 'x' }]) {
    assert.equal(await etudiant().json('POST', '/dossiers', mauvais), 'DEMANDE_INVALIDE');
  }
  assert.equal((await etudiant().brut('POST', '/dossiers', '{', { 'Content-Type': 'application/json' })).status, 400);
  assert.equal(await etudiant().json('POST', '/dossiers', { ...depot, referent: identifiant() }), 'DESACTIVE');
});

test('codes de dossier : bloqués après 40 essais faux depuis une adresse', async () => {
  const { depot } = dossier(refs[0]);
  const c = etudiant();
  await c.json('POST', '/dossiers', depot);
  for (let i = 0; i < 40; i++) assert.equal(await c.json('POST', '/dossiers/ouvrir', { jeton: randomBytes(32).toString('hex') }), 'CODE_INCONNU');
  assert.equal(await c.json('POST', '/dossiers/ouvrir', { jeton: depot.jeton }), 'TROP_ESSAIS');
  assert.equal((await etudiant().json('POST', '/dossiers/ouvrir', { jeton: depot.jeton })).id, depot.id, 'les autres adresses ne sont pas gênées');
});

test('la base ne contient ni texte, ni jeton, ni casier utilisable', async () => {
  const { depot, code } = dossier(refs[0]);
  await etudiant().json('POST', '/dossiers', depot);
  banc.reveal.base.ecrire('DELETE FROM sessions WHERE expire = 0');
  const octets = Buffer.concat(['reveal.db', 'reveal.db-wal'].filter((n) => existsSync(join(banc.donnees, n))).map((n) => readFileSync(join(banc.donnees, n))));
  for (const interdit of ['SECRET-DU-SIGNALEMENT', depot.jeton, code]) assert.ok(!octets.includes(interdit), interdit);
  for (const interdit of [depot.casier, refs[0].client.jeton]) assert.ok(!octets.includes(Buffer.from(interdit, 'base64url')));
});

test('suppressions : dossier clos après 90 jours, inactif après 12 mois, avec leurs fichiers', async () => {
  const c = etudiant();
  const f = identifiant();
  await c.brut('PUT', `/fichiers/${f}`, randomBytes(100));
  const clos = dossier(refs[1]);
  clos.depot.fichiers = [f];
  const ouvert = dossier(refs[1]);
  await c.json('POST', '/dossiers', clos.depot);
  await c.json('POST', '/dossiers', ouvert.depot);
  await refs[1].client.json('POST', `/referent/dossiers/${clos.depot.id}/etat`, { clos: true });
  const ids = async () => (await refs[1].client.connecter(refs[1].cles), (await refs[1].client.json('GET', '/referent/dossiers?revision=')).dossiers.map((d: any) => d.id));
  banc.reveal.entretenir(Date.now() + 89 * JOUR);
  assert.ok((await ids()).includes(clos.depot.id));
  banc.reveal.entretenir(Date.now() + 91 * JOUR);
  assert.ok(!(await ids()).includes(clos.depot.id));
  assert.ok((await ids()).includes(ouvert.depot.id));
  assert.ok(!existsSync(join(banc.donnees, 'fichiers', f)));
  assert.equal(await etudiant().json('POST', '/dossiers/ouvrir', { jeton: clos.depot.jeton }), 'CODE_INCONNU');
  banc.reveal.entretenir(Date.now() + 366 * JOUR);
  assert.ok(!(await ids()).includes(ouvert.depot.id));
  assert.ok(readdirSync(join(banc.donnees, 'sauvegardes')).length >= 3);
});

test('un référent retiré perd son accès aussitôt et ne reçoit plus rien', async () => {
  const { depot } = dossier(refs[1]);
  await etudiant().json('POST', '/dossiers', depot);
  await refs[1].client.connecter(refs[1].cles);
  await admin.connecter(admin.cles);
  admin.etablissements[0].campus[0].referents = [refs[0].fiche];
  assert.equal(await admin.publier(), undefined);
  assert.equal(await refs[1].client.json('GET', '/referent/dossiers?revision='), 'SESSION');
  assert.equal(await refs[1].client.connecter(refs[1].cles), 'DESACTIVE');
  assert.equal(await etudiant().json('POST', '/dossiers', dossier(refs[1]).depot), 'DESACTIVE');
  assert.equal(await etudiant().json('POST', '/dossiers/repondre', { jeton: depot.jeton, message: { id: identifiant(), n: 2, corps: b(randomBytes(1100)) }, fichiers: [] }), 'DESACTIVE');
  assert.equal((await etudiant().json('POST', '/dossiers/ouvrir', { jeton: depot.jeton })).id, depot.id, 'l’étudiant peut encore lire les réponses');
});

test('tout survit à un redémarrage du serveur', async () => {
  const b2 = await demarrer();
  const { refs: r } = await campusOuvert(b2);
  const { depot } = dossier(r[0]);
  await r[0].client.json('POST', '/dossiers', depot);
  const { Base } = await import('../serveur/base.ts');
  const copie = new Base(join(b2.donnees, 'reveal.db'));
  assert.equal(copie.lire<{ n: number }>('SELECT count(*) AS n FROM dossiers')!.n, 1);
  copie.fermer();
  await b2.fermer();
});
