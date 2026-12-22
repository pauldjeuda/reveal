import assert from 'node:assert/strict';
import { test } from 'node:test';
import s from 'libsodium-wrappers-sumo';
import { normaliser, tirerCode } from '../src/app/coeur/constantes.ts';
import * as p from '../src/app/coeur/protocole.ts';
import * as noeud from '../serveur/cles.ts';

await s.ready;
const secours = p.nouveauSecours();
const { boite: ref, annuaire: admin } = p.clesDuSecours(secours);
const { boite: autre, annuaire: autreAdmin } = p.clesDuSecours(p.nouveauSecours());
const code = tirerCode(6);
const d = p.nouveauDossier(code, ref.publicKey);
const signalement = { texte: 'Je suis témoin. ' + 'é'.repeat(4900), pieces: [] };
const e1 = { n: 1, sens: 'E' as const, corps: p.ecrireEtudiant('D1', d.k, 1, signalement, ref.publicKey) };
const k = p.ouvrirEnveloppe(d.enveloppe, ref);
const r1 = { n: 1, sens: 'R' as const, corps: p.ecrireReferent('D1', k, 1, { texte: 'Merci.', pieces: [] }) };
const modifier = (b: Uint8Array) => { const c = b.slice(); c[c.length - 1] ^= 1; return c; };

test('le référent lit le signalement', () => assert.deepEqual(p.lire('D1', k, [e1], ref), [signalement]));

test("l'étudiant revient avec son code seul, lit la réponse et écrit encore", () => {
  const c = p.cleDuCode(normaliser(` ${code.slice(0, 3)}-${code.slice(3).toLowerCase()} `));
  assert.equal(c.jeton, d.jeton);
  const k2 = p.ouvrirCasier(d.casier, c.casier);
  assert.equal(p.lire('D1', k2, [r1])[0]?.texte, 'Merci.');
  const e2 = { n: 2, sens: 'E' as const, corps: p.ecrireEtudiant('D1', k2, 2, { texte: 'Oui', pieces: [] }, ref.publicKey) };
  assert.equal(p.lire('D1', k, [e2], ref)[0]?.texte, 'Oui');
});

test('code volé : le signalement reste illisible, même avec d’autres clés', () => {
  const vol = p.ouvrirCasier(d.casier, p.cleDuCode(code).casier);
  assert.deepEqual(p.lire('D1', vol, [e1]), [null]);
  assert.deepEqual(p.lire('D1', vol, [e1], autre), [null]);
});

test('un autre code ne donne ni le dossier ni le casier', () => {
  const c = p.cleDuCode(tirerCode(6));
  assert.notEqual(c.jeton, d.jeton);
  assert.throws(() => p.ouvrirCasier(d.casier, c.casier));
});

test('message modifié, déplacé, renuméroté ou inventé : rejeté', () => {
  assert.deepEqual(p.lire('D1', k, [{ ...e1, corps: modifier(e1.corps) }, { ...e1, n: 2 }, { ...r1, n: 2 }, { ...r1, corps: modifier(r1.corps) }], ref), [null, null, null, null]);
  assert.deepEqual(p.lire('D2', k, [e1, r1], ref), [null, null]);
  const faux = p.ecrireEtudiant('D1', s.randombytes_buf(64), 1, signalement, ref.publicKey);
  assert.deepEqual(p.lire('D1', k, [{ ...e1, corps: faux }], ref), [null]);
});

test('coffre du référent : bonne phrase, mauvaise phrase, restauration', () => {
  const coffre = p.verrouiller(secours, 'le fleuve coule vers la mer');
  assert.equal(p.ouvrirCoffre(coffre, 'le fleuve coule vers la mer'), secours);
  assert.deepEqual(p.clesDuSecours(secours).boite, ref);
  assert.throws(() => p.ouvrirCoffre(coffre, 'le fleuve coule vers la mere'));
  assert.equal(secours.length, 28);
  assert.throws(() => p.clesDuSecours((secours[0] === 'A' ? 'B' : 'A') + secours.slice(1, 26) + '##'));
});

test('brouillon scellé puis rouvert', () => assert.equal(p.desceller(p.sceller('Bonjour', ref.publicKey), ref), 'Bonjour'));

test('empreinte : 6 groupes de 5 chiffres, différente pour une autre clé', () => {
  assert.match(p.empreinte(ref.publicKey), /^(\d{5} ){5}\d{5}$/);
  assert.notEqual(p.empreinte(ref.publicKey), p.empreinte(autre.publicKey));
});

test('annuaire : signé par l’administrateur accepté, modifié ou signé par un autre refusé', () => {
  const cle = s.to_base64(admin.publicKey);
  const octets = s.from_string('{"version":1}');
  const sig = p.signerAnnuaire(octets, admin);
  assert.ok(p.signatureValide(octets, sig, cle));
  assert.ok(!p.signatureValide(s.from_string('{"version":2}'), sig, cle));
  assert.ok(!p.signatureValide(octets, p.signerAnnuaire(octets, autreAdmin), cle));
});

test('le serveur et l’application calculent les mêmes clés et les mêmes signatures', () => {
  const code = noeud.nouveauSecours();
  const cles = p.clesDuSecours(code);
  assert.equal(noeud.clePublique(code, 'annuaire'), s.to_base64(cles.annuaire.publicKey));
  assert.equal(noeud.clePublique(code, 'connexion'), s.to_base64(cles.connexion.publicKey));
  assert.ok(noeud.signatureValide(noeud.messageConnexion('abc'), p.signerDefi('abc', cles.connexion), cles.connexion.publicKey));
  assert.ok(!noeud.signatureValide(noeud.messageConnexion('abd'), p.signerDefi('abc', cles.connexion), cles.connexion.publicKey));
});

test('trois clés différentes pour trois usages', () => {
  const c = p.clesDuSecours(secours);
  assert.equal(new Set([c.boite, c.connexion, c.annuaire].map((x) => s.to_hex(x.publicKey))).size, 3);
});

for (const taille of [0, 1, 65536, 65537, 200_000]) {
  test(`fichier de ${taille} octets`, () => {
    const f = s.randombytes_buf(taille);
    const { corps, cle } = p.chiffrerFichier(f);
    assert.deepEqual(p.dechiffrerFichier(corps, cle), f);
    assert.throws(() => p.dechiffrerFichier(modifier(corps), cle));
    if (taille > 65536) assert.throws(() => p.dechiffrerFichier(corps.subarray(0, 24 + 65536 + 17), cle));
  });
}
