import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { type Browser, type BrowserContextOptions, type Page, chromium, expect, test } from '@playwright/test';
import encodeQR from 'qr';

const PHRASE = 'le fleuve coule vers la mer';
const CAMERA = join(tmpdir(), 'reveal-camera.y4m');
/** Ionic garde les écrans précédents : on ne regarde que l'écran affiché. */
const ecran = (p: Page) => p.locator('ion-router-outlet > .ion-page:not(.ion-page-hidden):not(.ion-page-invisible)').last();
const bouton = (p: Page, nom: string | RegExp) => ecran(p).getByRole('button', { name: nom });
const titre = (p: Page, nom: string | RegExp) => expect(ecran(p).getByRole('heading', { level: 1, name: nom })).toBeVisible({ timeout: 12_000 });
/** Aucun écran ne doit déborder sur le côté. */
const image = async (p: Page, nom: string) => {
  await p.waitForTimeout(450);
  expect(await ecran(p).locator('ion-content').evaluate(async (c: HTMLIonContentElement) => {
    const zone = await c.getScrollElement();
    return zone.scrollWidth - zone.clientWidth;
  }), nom).toBeLessThanOrEqual(0);
  if (process.env['CAPTURES']) await p.screenshot({ path: `${process.env['CAPTURES']}/${nom}.png` });
};
const erreurs: string[] = [];
/** Un refus prévu du serveur (code faux, liste absente) apparaît dans la console du navigateur : ce n'est pas une erreur. */
const surveiller = (p: Page) => {
  p.on('pageerror', (e) => erreurs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && !/status of 4\d\d|ERR_INTERNET_DISCONNECTED|ERR_FAILED/.test(m.text()) && erreurs.push(m.text()));
};
/** Contrôle visuel : VARIANTE=sombre, petit ou gros. */
const VARIANTES: Record<string, BrowserContextOptions> = { sombre: { colorScheme: 'dark' }, petit: { viewport: { width: 320, height: 568 } }, gros: {} };
const variante = process.env['VARIANTE'] ?? '';
const options: BrowserContextOptions = { baseURL: 'http://localhost:4300', viewport: { width: 390, height: 844 }, locale: 'fr-FR', ...VARIANTES[variante] };
const agrandir = async (p: Page) => { if (variante === 'gros') await p.addInitScript(() => addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '150%'; })); };
/** Un contexte de navigateur est un téléphone : rien n'est partagé avec les autres. */
const telephone = async (b: Browser): Promise<Page> => {
  const p = await (await b.newContext(options)).newPage();
  surveiller(p);
  await agrandir(p);
  await p.goto('/');
  return p;
};

/** Fait voir une image à la caméra du téléphone de l'administrateur. */
function filmer(gris: (x: number, y: number) => number) {
  const L = 640, H = 480;
  const y = Buffer.alloc(L * H);
  for (let i = 0; i < y.length; i++) y[i] = gris(i % L, Math.floor(i / L));
  writeFileSync(CAMERA, Buffer.concat([Buffer.from(`YUV4MPEG2 W${L} H${H} F10:1 Ip A1:1 C420jpeg\n`), ...Array(3).fill(Buffer.concat([Buffer.from('FRAME\n'), y, Buffer.alloc((L * H) / 2, 128)]))]));
}
const filmerTexte = (texte: string) => {
  const m = encodeQR(texte, 'raw', { border: 4 });
  const pas = 400 / m.length;
  filmer((x, y) => { const c = m[Math.floor((y - 40) / pas)]?.[Math.floor((x - 120) / pas)]; return c === undefined ? 90 : c ? 20 : 235; });
};
/** Filme le vrai écran du référent. */
async function filmerEcran(p: Page) {
  const png = await ecran(p).getByRole('img', { name: /Code à scanner/ }).screenshot();
  const [l, h, pixels] = await p.evaluate(async (b64) => {
    const i = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))]));
    const c = new OffscreenCanvas(i.width, i.height).getContext('2d')!;
    c.drawImage(i, 0, 0);
    return [i.width, i.height, Array.from(c.getImageData(0, 0, i.width, i.height).data.filter((_, n) => n % 4 === 1))] as const;
  }, png.toString('base64'));
  filmer((x, y) => { const px = x - ((640 - l) >> 1), py = y - ((480 - h) >> 1); return px < 0 || py < 0 || px >= l || py >= h ? 90 : pixels[py * l + px]; });
}

async function accueil(p: Page) {
  const commencer = bouton(p, 'Commencer');
  await expect(commencer.or(bouton(p, 'Faire un signalement'))).toBeVisible();
  if (await commencer.isVisible()) await commencer.click();
}
async function choisirPhrase(p: Page) {
  await ecran(p).getByLabel(/Phrase secrète/).fill(PHRASE);
  await ecran(p).getByLabel('Confirmez la phrase').fill(PHRASE);
}
async function allerEspace(p: Page) {
  await accueil(p);
  await bouton(p, 'À propos').click();
  await image(p, '20-a-propos');
  await bouton(p, /Espace professionnel/).click();
  await titre(p, 'Espace professionnel');
}
async function retrouver(p: Page, secours: string) {
  await allerEspace(p);
  await bouton(p, /Utiliser mon code de secours/).click();
  await ecran(p).getByLabel(/Code de secours/).fill(secours.toLowerCase());
  await choisirPhrase(p);
  await bouton(p, 'Ouvrir mon espace').click();
}
async function ouvrir(p: Page, phrase = PHRASE) {
  await ecran(p).getByLabel('Phrase secrète').fill(phrase);
  await bouton(p, 'Ouvrir').click();
}
/** Active un espace jusqu'à l'écran de confirmation. Renvoie le code de secours. */
async function activer(p: Page, code: string, captures = false): Promise<string> {
  await allerEspace(p);
  if (captures) await image(p, '21-espace');
  await bouton(p, /Activer mon espace/).click();
  await ecran(p).getByLabel('Code d’activation').fill(code.toLowerCase());
  await choisirPhrase(p);
  if (captures) await image(p, '22-activer');
  await bouton(p, 'Activer').click();
  await titre(p, 'Notez votre code de secours');
  const groupes = await ecran(p).locator('li').allInnerTexts();
  expect(groupes).toHaveLength(7);
  if (captures) {
    // Application fermée avant d'avoir noté le code : il est montré de nouveau.
    await p.reload();
    await p.goto('/');
    await allerEspace(p);
    await ouvrir(p);
    await titre(p, 'Notez votre code de secours');
    expect(await ecran(p).locator('li').allInnerTexts()).toEqual(groupes);
    await image(p, '23-secours');
  }
  const n = Number((await ecran(p).getByText(/Recopiez le groupe/).innerText()).match(/\d/)![0]);
  await ecran(p).getByLabel(`Groupe ${n}`).fill(groupes[n - 1]);
  await bouton(p, 'C’est noté').click();
  await titre(p, /l’administrateur vous confirme/);
  return groupes.join('');
}

async function jusquauRecit(p: Page, campus: string, referent: string, texte: string) {
  await accueil(p);
  await bouton(p, 'Faire un signalement').click();
  await ecran(p).getByRole('radio', { name: campus }).click();
  await bouton(p, 'Continuer').click();
  await titre(p, /À qui voulez-vous écrire/);
  await ecran(p).getByRole('radio', { name: referent }).click();
  await bouton(p, 'Continuer').click();
  await titre(p, /Que s’est-il passé/);
  await ecran(p).getByLabel('Votre récit').fill(texte);
}
async function lireCode(p: Page): Promise<string> {
  await titre(p, 'Notez ce code');
  const code = (await ecran(p).locator('.code').innerText()).replace(/\s/g, '');
  expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{6}$/);
  await expect(bouton(p, 'Envoyer')).toBeDisabled();
  await ecran(p).getByLabel('Recopiez votre code').fill(code.toLowerCase());
  return code;
}
async function envoyer(p: Page, captures = false): Promise<string> {
  const code = await lireCode(p);
  if (captures) await image(p, '07-code');
  await bouton(p, 'Envoyer').click();
  await titre(p, 'Votre message est parti.');
  if (captures) await image(p, '08-envoye');
  await bouton(p, 'Terminer').click();
  return code;
}
async function signaler(p: Page, texte: string, referent = 'Edwige'): Promise<string> {
  await jusquauRecit(p, 'Campus d’Eyang', referent, texte);
  await bouton(p, 'Continuer').click();
  await bouton(p, 'Continuer sans fichier').click();
  return envoyer(p);
}
async function reprendre(p: Page, code: string) {
  await accueil(p);
  await bouton(p, 'Reprendre avec mon code').click();
  await ecran(p).getByLabel('Votre code').fill(code);
  await bouton(p, 'Ouvrir mon dossier').click();
}

test.describe.configure({ mode: 'serial' });
test.afterEach(() => { expect(erreurs.splice(0)).toEqual([]); });
/** Codes de secours des référents activés dans le premier parcours. */
let secoursEdwige = '';
let codeActivationUtilise = '';

test('les trois rôles, trois téléphones : confirmation, signalement avec fichiers, échange, clôture', async ({ browser }) => {
  test.setTimeout(300_000);
  // ---------- Rien n'est ouvert ----------
  const etudiant = await telephone(browser);
  await image(etudiant, '01-bienvenue');
  await bouton(etudiant, 'Commencer').click();
  await image(etudiant, '02-accueil');
  await bouton(etudiant, 'Faire un signalement').click();
  await expect(ecran(etudiant).getByText('Aucun établissement n’est encore ouvert dans Reveal.')).toBeVisible();
  await bouton(etudiant, 'Retour').click();

  // ---------- Administrateur : première ouverture, la liste est signée ----------
  filmer(() => 90);
  const navigateurAdmin = await chromium.launch({
    executablePath: process.env['CHROME'],
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${CAMERA}`],
  });
  const contexte = await navigateurAdmin.newContext(options);
  const admin = await contexte.newPage();
  surveiller(admin);
  await agrandir(admin);
  await admin.goto('/');
  await retrouver(admin, process.env['SECOURS_ADMIN']!);
  await titre(admin, 'Établissements');
  await expect(ecran(admin).getByRole('heading', { name: 'Institut Universitaire Saint Jean' })).toBeVisible();
  await expect(bouton(admin, /Campus d’Eyang.*À compléter/)).toBeVisible();
  await expect(bouton(admin, /Campus d’Etokkoss.*À compléter/)).toBeVisible();
  await image(admin, '40-admin');
  await bouton(admin, /Campus d’Eyang/).click();
  await titre(admin, 'Campus d’Eyang');
  await image(admin, '41-campus');
  const inviter = async (nom: string) => {
    const carte = ecran(admin).locator('section', { has: admin.getByRole('heading', { name: nom }) });
    await carte.getByRole('button', { name: 'Créer son code d’activation' }).click();
    await expect(carte.getByText('Code remis')).toBeVisible();
    return (await carte.locator('.code').innerText()).replace(/\s/g, '');
  };

  // ---------- Edwige active son espace ----------
  codeActivationUtilise = await inviter('Edwige');
  await image(admin, '42-code-activation');
  const edwige = await telephone(browser);
  await allerEspace(edwige);
  await bouton(edwige, /Activer mon espace/).click();
  await ecran(edwige).getByLabel('Code d’activation').fill('000000');
  await choisirPhrase(edwige);
  await bouton(edwige, 'Activer').click();
  await expect(ecran(edwige).getByText('Ce code est faux, expiré ou déjà utilisé.')).toBeVisible();
  await edwige.goto('/');
  secoursEdwige = await activer(edwige, codeActivationUtilise, true);
  await image(edwige, '24-confirmation');

  // ---------- L'administrateur scanne : d'abord un faux code, puis le vrai ----------
  await bouton(admin, 'Confirmer Edwige').click({ timeout: 12_000 });
  await titre(admin, 'Confirmer Edwige');
  filmerTexte('https://exemple.cm');
  await bouton(admin, 'Saisir des chiffres à la place').click();
  await bouton(admin, 'Revenir au scan').click();
  await expect(ecran(admin).getByText('Ce n’est pas un code Reveal.')).toBeVisible({ timeout: 10_000 });
  const idEdwige = admin.url().split('/').pop()!;
  filmerTexte(`REVEAL1|${idEdwige}|${'A'.repeat(43)}`);
  await bouton(admin, 'Saisir des chiffres à la place').click();
  await bouton(admin, 'Revenir au scan').click();
  await expect(ecran(admin).getByText('Ne confirmez pas.')).toBeVisible({ timeout: 10_000 });
  await image(admin, '44-alerte');
  await filmerEcran(edwige);
  await bouton(admin, 'Retour').click();
  await bouton(admin, 'Confirmer Edwige').click();
  await expect(ecran(admin).getByText('C’est confirmé.')).toBeVisible({ timeout: 10_000 });
  await image(admin, '45-confirme');
  await bouton(admin, 'Terminer').click();
  await titre(edwige, 'Dossiers');
  await expect(ecran(edwige).getByText('Aucun dossier à traiter.')).toBeVisible();

  // Un seul référent confirmé : le campus reste invisible.
  await bouton(etudiant, 'Faire un signalement').click();
  await expect(ecran(etudiant).getByText('Aucun campus n’est encore ouvert dans Reveal.')).toBeVisible();
  await bouton(etudiant, 'Retour').click();

  // ---------- Vitale, avec les chiffres dictés ----------
  const codeVitale = await inviter('Vitale');
  const vitale = await telephone(browser);
  await activer(vitale, codeVitale);
  await bouton(vitale, 'Le scan ne marche pas ?').click();
  await expect(ecran(vitale).locator('.mono')).toHaveText(/^(\d{5} ){5}\d{5}$/);
  const chiffres = await ecran(vitale).locator('.mono').innerText();
  await image(vitale, '25-dictee');
  await bouton(admin, 'Confirmer Vitale').click({ timeout: 12_000 });
  filmer(() => 90);
  await image(admin, '43-scan');
  await bouton(admin, 'Saisir des chiffres à la place').click();
  const faux = chiffres.replace(/^(\d{5} \d{5} )(\d)/, (_, a, c) => a + ((Number(c) + 1) % 10));
  await ecran(admin).getByLabel('Les 30 chiffres').fill(faux);
  await expect(ecran(admin).getByText('Le groupe n° 3 est différent.')).toBeVisible();
  await expect(bouton(admin, 'Confirmer')).toBeDisabled();
  await image(admin, '46-chiffres');
  await ecran(admin).getByLabel('Les 30 chiffres').fill(chiffres);
  await bouton(admin, 'Confirmer').click();
  await bouton(admin, 'Terminer').click();
  await expect(ecran(admin).getByText('Ce campus est ouvert')).toBeVisible();
  await image(admin, '47-campus-ouvert');
  await titre(vitale, 'Dossiers');
  await navigateurAdmin.close();

  // ---------- Étudiant ----------
  await bouton(etudiant, 'Faire un signalement').click();
  await expect(ecran(etudiant).getByRole('radio')).toHaveCount(1);
  await ecran(etudiant).getByRole('searchbox').fill('iusj éyang');
  await ecran(etudiant).getByRole('radio', { name: /Campus d’Eyang/ }).click();
  await image(etudiant, '03-etablissement');
  await bouton(etudiant, 'Continuer').click();
  await ecran(etudiant).getByRole('radio', { name: /Edwige/ }).click();
  await image(etudiant, '04-referent');
  await bouton(etudiant, 'Continuer').click();
  await expect(bouton(etudiant, 'Continuer')).toBeDisabled();
  for (const x of ['Je suis témoin.', 'Moqueries ou insultes.', 'En ligne.', 'Je ne me sens pas en sécurité.']) await bouton(etudiant, x).click();
  await expect(ecran(etudiant).getByText('Gendarmerie')).toBeVisible();
  await expect(ecran(etudiant).getByLabel('Votre récit')).toHaveValue('Je suis témoin. Moqueries ou insultes. En ligne. Je ne me sens pas en sécurité. ');
  await image(etudiant, '05-recit');
  await bouton(etudiant, 'Continuer').click();
  const photo = await etudiant.evaluate(async () => {
    const c = new OffscreenCanvas(3000, 1500);
    const d = c.getContext('2d')!;
    d.fillStyle = '#7fa8a5'; d.fillRect(0, 0, 3000, 1500); d.fillStyle = '#14292d'; d.fillRect(400, 300, 900, 700);
    return Array.from(new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()));
  });
  await ecran(etudiant).locator('input[type=file]').setInputFiles({ name: 'capture.png', mimeType: 'image/png', buffer: Buffer.from(photo) });
  await expect(ecran(etudiant).getByText('Lieu et date retirés')).toBeVisible();
  for (const [quoi, nom] of [['Enregistrer un son', 'Son, 0:02'], ['Filmer', 'Vidéo, 0:02']]) {
    await bouton(etudiant, new RegExp(quoi)).click();
    await expect(ecran(etudiant).getByRole('timer')).toContainText('0:02');
    if (quoi === 'Filmer') await image(etudiant, '06-filmer');
    await bouton(etudiant, 'Arrêter et garder').click();
    await expect(ecran(etudiant).getByText(nom)).toBeVisible();
  }
  await expect(bouton(etudiant, /Filmer/)).toHaveCount(0);
  await image(etudiant, '06-joindre');
  await bouton(etudiant, 'Continuer').click();
  const code = await envoyer(etudiant, true);

  // Le code ne redonne jamais le signalement.
  await reprendre(etudiant, code);
  await titre(etudiant, 'Mon dossier');
  await expect(ecran(etudiant).getByRole('status')).toHaveText('Envoyé');
  await expect(ecran(etudiant).getByText('Moqueries')).toHaveCount(0);

  // ---------- Edwige reçoit seule le message, Vitale n'en sait rien ----------
  await expect(bouton(edwige, /Dossier .* Danger signalé/)).toBeVisible({ timeout: 20_000 });
  await image(edwige, '26-dossiers');
  await expect(ecran(vitale).getByText('Aucun dossier à traiter.')).toBeVisible();
  await bouton(edwige, /Dossier .* Danger signalé/).click();
  await expect(ecran(edwige).getByText('Je suis témoin. Moqueries ou insultes.')).toBeVisible();
  await bouton(edwige, /Photo/).click();
  await expect.poll(() => ecran(edwige).locator('img.apercu').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(2400);
  await bouton(edwige, /Son/).click();
  await expect.poll(() => ecran(edwige).locator('audio').evaluate((a: HTMLAudioElement) => a.readyState)).toBeGreaterThan(0);
  await bouton(edwige, /Vidéo/).click();
  await expect.poll(() => ecran(edwige).locator('video').evaluate((v: HTMLVideoElement) => v.videoWidth)).toBeGreaterThan(0);
  await image(edwige, '27-lire');
  await expect(ecran(etudiant).getByRole('status')).toHaveText('Lu', { timeout: 20_000 });
  await bouton(edwige, 'Répondre').click();
  await bouton(edwige, /Merci de m’avoir écrit/).click();
  await image(edwige, '28-repondre');
  await bouton(edwige, 'Envoyer').click();
  await expect(ecran(edwige).locator('.bulle.moi')).toContainText('Merci de m’avoir écrit');

  // ---------- La réponse arrive seule chez l'étudiant ----------
  await expect(ecran(etudiant).getByRole('status')).toHaveText('Réponse reçue', { timeout: 20_000 });
  await expect(ecran(etudiant).locator('.bulle').last()).toContainText('Je prends votre message au sérieux');
  await bouton(etudiant, 'Oui, je suis en sécurité.').click();
  await image(etudiant, '10-dossier');
  await bouton(etudiant, 'Envoyer').click();
  await expect(ecran(etudiant).locator('.bulle.moi').last()).toHaveText('Oui, je suis en sécurité.');
  await expect(ecran(edwige).getByText('Oui, je suis en sécurité.')).toBeVisible({ timeout: 20_000 });
  await bouton(etudiant, 'Effacer de ce téléphone').click();
  await image(etudiant, '11-effacer');
  await etudiant.getByRole('button', { name: 'Effacer', exact: true }).click();

  // ---------- Clôture, réouverture par le référent, puis par l'étudiant ----------
  const clore = async () => {
    await bouton(edwige, 'Clôturer le dossier').click();
    await edwige.getByRole('button', { name: 'Clôturer', exact: true }).click();
    await titre(edwige, 'Dossiers');
    await expect(ecran(edwige).getByText('Aucun dossier à traiter.')).toBeVisible();
  };
  await clore();
  await bouton(edwige, 'Clos').click();
  await bouton(edwige, /Clos le/).click();
  await bouton(edwige, 'Rouvrir le dossier').click();
  await bouton(edwige, 'À traiter').click();
  await bouton(edwige, /En cours/).click();
  await expect(ecran(edwige).getByText('Danger signalé')).toHaveCount(0);
  await clore();
  await reprendre(etudiant, code);
  await expect(ecran(etudiant).getByRole('status')).toHaveText('Clos');
  await ecran(etudiant).getByLabel('Votre message').fill('Cela recommence.');
  await bouton(etudiant, 'Envoyer').click();
  await expect(ecran(etudiant).getByRole('status')).toHaveText('Envoyé');
  await expect(bouton(edwige, /1 message à lire/)).toBeVisible({ timeout: 20_000 });
});

test('téléphone perdu : le code de secours rouvre les dossiers, le code d’activation ne sert plus', async ({ page, browser }) => {
  surveiller(page);
  await page.goto('/');
  await signaler(page, 'Un message pour Edwige.');
  const neuf = await telephone(browser);
  await retrouver(neuf, secoursEdwige);
  await titre(neuf, 'Dossiers');
  await bouton(neuf, /Nouveau/).click();
  await expect(ecran(neuf).getByText('Un message pour Edwige.')).toBeVisible();
  await bouton(neuf, 'Verrouiller').click();
  await expect(ecran(neuf).getByText('Edwige, Campus d’Eyang')).toBeVisible();
  await ouvrir(neuf, 'une mauvaise phrase tout à fait fausse');
  await expect(ecran(neuf).getByText('Phrase incorrecte.')).toBeVisible();
  await ouvrir(neuf, `  ${PHRASE} `);
  await titre(neuf, 'Dossiers');

  const voleur = await telephone(browser);
  await allerEspace(voleur);
  await bouton(voleur, /Activer mon espace/).click();
  await ecran(voleur).getByLabel('Code d’activation').fill(codeActivationUtilise);
  await choisirPhrase(voleur);
  await bouton(voleur, 'Activer').click();
  await expect(ecran(voleur).getByText('Ce code est faux, expiré ou déjà utilisé.')).toBeVisible();
});

test('réseau coupé : rien n’est perdu, un seul dossier est créé', async ({ page, context }) => {
  surveiller(page);
  await page.goto('/');
  await jusquauRecit(page, 'Campus d’Eyang', 'Vitale', 'Texte gardé pendant la coupure.');
  await bouton(page, 'Continuer').click();
  await bouton(page, 'Continuer sans fichier').click();
  await lireCode(page);
  // Dans l'APK, cet écran est déjà sur le téléphone ; dans un navigateur, il faut l'avoir chargé avant la coupure.
  await bouton(page, 'Urgence').click();
  await titre(page, /Besoin d’aide/);
  await bouton(page, 'Retour').click();
  await context.setOffline(true);
  await bouton(page, 'Envoyer').click();
  await expect(ecran(page).getByText('Pas de connexion.')).toBeVisible();
  await bouton(page, 'Urgence').click();
  await titre(page, /Besoin d’aide/);
  await image(page, '12-urgence');
  expect(await ecran(page).getByRole('link').evaluateAll((l) => l.map((x) => x.getAttribute('href')))).toEqual(['tel:117', 'tel:113', 'tel:119', 'tel:118']);
  await bouton(page, 'Retour').click();
  await context.setOffline(false);
  // La réponse du serveur se perd : le dossier est créé, mais le téléphone ne le sait pas.
  let perdues = 0;
  await page.route('**/dossiers', async (r) => { if (r.request().method() === 'POST' && !perdues++) { await r.fetch(); await r.abort(); } else await r.continue(); });
  await bouton(page, 'Réessayer').click();
  await expect(ecran(page).getByText('Pas de connexion.')).toBeVisible();
  await bouton(page, 'Réessayer').click();
  await titre(page, 'Votre message est parti.');
  expect(perdues).toBe(2);
});

test('quitter prévient, puis efface le texte', async ({ page }) => {
  surveiller(page);
  await page.goto('/');
  await jusquauRecit(page, 'Campus d’Eyang', 'Vitale', 'Un début de récit.');
  for (let i = 0; i < 3; i++) await bouton(page, 'Retour').click();
  await page.getByRole('button', { name: 'Rester' }).click();
  await expect(page.locator('ion-alert')).toHaveCount(0);
  await titre(page, 'Où étudiez-vous ?');
  await bouton(page, 'Retour').click();
  await page.getByRole('button', { name: 'Quitter', exact: true }).click();
  await titre(page, 'Révélez les faits, pas votre nom.');
  await bouton(page, 'Faire un signalement').click();
  await expect(bouton(page, 'Continuer')).toBeDisabled();
});

test('écran bord à bord : rien sous l’heure ni sous la barre de gestes', async ({ page }) => {
  surveiller(page);
  await page.goto('/');
  await page.addStyleTag({ content: 'html { --safe-area-inset-top: 50px; --safe-area-inset-bottom: 34px }' });
  await accueil(page);
  const urgence = (await bouton(page, 'Urgence').boundingBox())!;
  const bas = (await bouton(page, 'À propos').boundingBox())!;
  expect(urgence.y).toBeGreaterThanOrEqual(50);
  expect(bas.y + bas.height).toBeLessThanOrEqual(844 - 34);
});

test('code faux : message clair, rien n’est révélé', async ({ page }) => {
  surveiller(page);
  await page.goto('/');
  await reprendre(page, 'ZZZZZZ');
  await expect(ecran(page).getByText('Code incorrect ou dossier supprimé.')).toBeVisible();
  await image(page, '09-reprendre');
});

test('l’espace se ferme après 2 minutes et rend chaque brouillon à son dossier', async ({ page, browser }) => {
  surveiller(page);
  await page.goto('/');
  await signaler(page, 'Premier dossier de test.');
  await signaler(page, 'Second dossier de test.');
  const ref = await telephone(browser);
  await ref.clock.install();
  await retrouver(ref, secoursEdwige);
  await titre(ref, 'Dossiers');
  for (const [texte, brouillon] of [['Second', 'Brouillon A'], ['Premier', 'Brouillon B']]) {
    await bouton(ref, /Nouveau/).first().click();
    await expect(ecran(ref).getByText(`${texte} dossier de test.`)).toBeVisible();
    await bouton(ref, 'Répondre').click();
    await expect(ecran(ref).getByLabel('Votre réponse')).toHaveValue('');
    await ecran(ref).getByLabel('Votre réponse').fill(brouillon);
    if (texte === 'Premier') break;
    await bouton(ref, 'Retour').click();
    await bouton(ref, 'Retour').click();
    await titre(ref, 'Dossiers');
  }
  await ref.clock.fastForward(119_000);
  await titre(ref, 'Votre réponse');
  await ref.clock.fastForward(2_000);
  await titre(ref, 'Espace professionnel');
  await expect(ref.getByText('Brouillon')).toHaveCount(0);
  await ouvrir(ref);
  await titre(ref, 'Dossiers');
  // En tête, le dossier du premier parcours qui a un message à lire ; puis les plus récents : second, premier.
  await bouton(ref, /En cours/).nth(2).click();
  await expect(ecran(ref).getByText('Premier dossier de test.')).toBeVisible();
  await bouton(ref, 'Répondre').click();
  await expect(ecran(ref).getByLabel('Votre réponse')).toHaveValue('Brouillon B');
});

test('rien en clair, ni sur le téléphone, ni chez le serveur', async ({ page }) => {
  surveiller(page);
  await page.goto('/');
  const envois: string[] = [];
  page.on('request', (r) => { envois.push(r.url() + (r.postData() ?? '')); });
  const code = await signaler(page, 'SECRET-A-NE-PAS-TROUVER');
  const telephone = await page.evaluate(async () => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, location.href, (await indexedDB.databases()).length]));
  const dossier = process.env['DONNEES']!;
  const serveur = readdirSync(dossier).filter((n) => n.startsWith('reveal.db')).map((n) => readFileSync(join(dossier, n), 'latin1')).join('');
  expect(serveur.length).toBeGreaterThan(10_000);
  for (const lieu of [telephone, envois.join('|'), serveur]) {
    expect(lieu).not.toContain('SECRET-A');
    expect(lieu).not.toContain(code);
  }
  expect(telephone).toBe(JSON.stringify([{ 'reveal.liste': JSON.parse(telephone)[0]['reveal.liste'] }, {}, 'http://localhost:4300/accueil', 0]));
});

test('administrateur : ajoute un établissement, remplace un référent, dont l’accès est coupé', async ({ page, browser }) => {
  surveiller(page);
  await page.goto('/');
  await retrouver(page, process.env['SECOURS_ADMIN']!);
  await titre(page, 'Établissements');
  await image(page, '48-admin-ouvert');
  await bouton(page, 'Ajouter un établissement').click();
  const champs = { 'Nom de l’établissement': 'École d’essai', Sigle: 'EE', 'Téléphone de la cellule d’écoute': 'abc', 'Nom du campus': 'Campus nord', Ville: 'Garoua', 'Nom du référent titulaire': 'Aïcha', 'Nom du référent suppléant': 'Bruno' };
  for (const [nom, v] of Object.entries(champs)) await ecran(page).getByLabel(nom).fill(v);
  await expect(bouton(page, 'Enregistrer')).toBeDisabled();
  await ecran(page).getByLabel('Téléphone de la cellule d’écoute').fill('6 99 00 00 00');
  await image(page, '49-ajouter');
  await bouton(page, 'Enregistrer').click();
  await expect(ecran(page).getByRole('heading', { name: 'École d’essai' })).toBeVisible();
  await bouton(page, /Campus nord/).click();
  await bouton(page, 'Retirer ce campus').click();
  await page.getByRole('button', { name: 'Retirer', exact: true }).click();
  await titre(page, 'Établissements');
  await expect(ecran(page).getByRole('heading', { name: 'École d’essai' })).toHaveCount(0);

  const ref = await telephone(browser);
  await retrouver(ref, secoursEdwige);
  await titre(ref, 'Dossiers');
  await bouton(page, /Campus d’Eyang/).click();
  await ecran(page).locator('section', { has: page.getByRole('heading', { name: 'Edwige' }) }).getByRole('button', { name: 'Remplacer' }).click();
  await page.locator('ion-alert').getByRole('button', { name: 'Remplacer' }).click();
  await titre(page, 'Modifier le référent');
  await ecran(page).getByLabel('Nom affiché aux étudiants').fill('Solange');
  await bouton(page, 'Enregistrer').click();
  await expect(ecran(page).getByRole('heading', { name: 'Solange' })).toBeVisible();
  await expect(ecran(page).getByText('Les étudiants verront ce campus quand')).toBeVisible();

  await bouton(ref, 'Verrouiller').click();
  await ouvrir(ref);
  await expect(ecran(ref).getByText('Cet espace a été fermé par l’administrateur.')).toBeVisible();
});
