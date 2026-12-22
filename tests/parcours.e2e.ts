import { type Page, expect, test } from '@playwright/test';

const PHRASE = 'le fleuve coule vers la mer';
/** Ionic garde les écrans précédents : on ne regarde que l'écran affiché. */
const ecran = (p: Page) => p.locator('ion-router-outlet > .ion-page:not(.ion-page-hidden):not(.ion-page-invisible)').last();
const bouton = (p: Page, nom: string | RegExp) => ecran(p).getByRole('button', { name: nom });
const titre = (p: Page, nom: string | RegExp) => expect(ecran(p).getByRole('heading', { level: 1, name: nom })).toBeVisible();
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

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => erreurs.push(e.message));
  page.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
  await page.goto('/');
});
test.afterEach(() => { expect(erreurs.splice(0)).toEqual([]); });

async function jusquauCode(page: Page, ecole: string, referent: RegExp, texte: string) {
  await bouton(page, 'Commencer').click();
  await bouton(page, 'Faire un signalement').click();
  await ecran(page).getByRole('searchbox').fill(ecole);
  await ecran(page).getByRole('radio').first().click();
  await bouton(page, 'Continuer').click();
  await titre(page, /À qui voulez-vous écrire/);
  await ecran(page).getByRole('radio', { name: referent }).click();
  await bouton(page, 'Continuer').click();
  await titre(page, /Que s’est-il passé/);
  await ecran(page).getByLabel('Votre récit').fill(texte);
}
async function envoyer(page: Page): Promise<string> {
  await titre(page, 'Notez ce code');
  const code = (await ecran(page).locator('.code').innerText()).replace(/\s/g, '');
  expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{6}$/);
  await expect(bouton(page, 'Envoyer le signalement')).toBeDisabled();
  await ecran(page).getByLabel('Recopiez votre code').fill(code.toLowerCase());
  await image(page, '07-code');
  await bouton(page, 'Envoyer le signalement').click();
  await titre(page, 'Votre message est parti.');
  await image(page, '08-envoye');
  await bouton(page, 'Terminer').click();
  return code;
}
async function ouvrirEspace(page: Page) {
  await bouton(page, 'À propos').click();
  await image(page, '20-a-propos');
  await bouton(page, 'Ouvrir l’espace référent').click();
}
async function choisirPhrase(page: Page) {
  await ecran(page).getByLabel(/Phrase secrète/).fill(PHRASE);
  await ecran(page).getByLabel('Confirmez la phrase').fill(PHRASE);
}
async function reprendre(page: Page, code: string) {
  await bouton(page, 'Reprendre avec mon code').click();
  await ecran(page).getByLabel('Votre code').fill(code);
  await image(page, '09-reprendre');
  await bouton(page, 'Ouvrir mon dossier').click();
}

test('parcours complet : activation, signalement avec trois fichiers, échange, clôture', async ({ page }) => {
  await image(page, '01-bienvenue');
  await bouton(page, 'Commencer').click();
  await image(page, '02-accueil');

  // L'établissement A n'est pas trouvable tant que sa titulaire n'est pas vérifiée.
  await bouton(page, 'Faire un signalement').click();
  await ecran(page).getByRole('searchbox').fill('universite exemple');
  await expect(ecran(page).getByRole('radio')).toHaveCount(1);
  await ecran(page).getByRole('button', { name: 'Retour' }).click();

  // Référent, étapes 1 à 4.
  await ouvrirEspace(page);
  await image(page, '21-espace-vide');
  await bouton(page, 'Activer mon espace').click();
  await ecran(page).getByLabel('Code d’activation').fill('reva24');
  await choisirPhrase(page);
  await image(page, '22-activer');
  await bouton(page, 'Activer').click();
  await titre(page, 'Votre code de secours');
  const groupes = await ecran(page).locator('li').allInnerTexts();
  expect(groupes).toHaveLength(7);
  const n = Number((await ecran(page).getByText(/Recopiez le groupe/).innerText()).match(/\d/)![0]);
  await image(page, '23-secours');
  await ecran(page).getByLabel(`Groupe ${n}`).fill(groupes[n - 1]);
  await bouton(page, 'Continuer').click();
  await titre(page, 'Faire vérifier votre clé');
  await expect(ecran(page).getByRole('img', { name: /QR code/ })).toBeVisible();
  await bouton(page, 'Dicter des chiffres à la place').click();
  await expect(ecran(page).locator('.mono')).toHaveText(/^(\d{5} ){5}\d{5}$/);
  await image(page, '24-cle');
  await bouton(page, 'L’administrateur a confirmé').click();
  await titre(page, 'Dossiers');
  await expect(ecran(page).getByText('Aucun dossier à traiter')).toBeVisible();
  await bouton(page, 'Verrouiller').click();
  await image(page, '25-deverrouiller');
  await bouton(page, 'Quitter l’espace').click();

  // Étudiant, étapes 3 à 8.
  await bouton(page, 'Faire un signalement').click();
  await ecran(page).getByRole('searchbox').fill('UEA');
  await ecran(page).getByRole('radio', { name: /Yaoundé/ }).click();
  await image(page, '03-etablissement');
  await bouton(page, 'Continuer').click();
  await ecran(page).getByRole('radio', { name: /titulaire/ }).click();
  await image(page, '04-referent');
  await bouton(page, 'Continuer').click();
  await expect(bouton(page, 'Continuer')).toBeDisabled();
  for (const p of ['Je suis témoin.', 'Moqueries ou insultes.', 'En ligne.', 'Je ne me sens pas en sécurité.']) await bouton(page, p).click();
  await expect(ecran(page).getByText('Gendarmerie')).toBeVisible();
  await expect(ecran(page).getByLabel('Votre récit')).toHaveValue('Je suis témoin. Moqueries ou insultes. En ligne. Je ne me sens pas en sécurité. ');
  await image(page, '05-recit');
  await bouton(page, 'Continuer').click();

  const photo = await page.evaluate(async () => {
    const c = new OffscreenCanvas(3000, 1500);
    c.getContext('2d')!.fillRect(0, 0, 3000, 1500);
    return Array.from(new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()));
  });
  await ecran(page).locator('input[type=file]').setInputFiles({ name: 'capture.png', mimeType: 'image/png', buffer: Buffer.from(photo) });
  await expect(ecran(page).getByText('Position retirée')).toBeVisible();
  for (const [ouvrir, nom] of [['Enregistrer un son', 'Son, 0:02'], ['Filmer', 'Vidéo, 0:02']]) {
    await bouton(page, new RegExp(ouvrir)).click();
    await expect(ecran(page).getByRole('timer')).toContainText('0:02');
    if (ouvrir === 'Filmer') await image(page, '06-filmer');
    await bouton(page, 'Arrêter et garder').click();
    await expect(ecran(page).getByText(nom)).toBeVisible();
  }
  await expect(bouton(page, /Filmer/)).toHaveCount(0);
  await image(page, '06-joindre');
  await bouton(page, 'Continuer').click();
  const code = await envoyer(page);

  // Le signalement n'est plus dans l'application, ni l'état « Envoyé » relisible.
  await reprendre(page, code);
  await titre(page, 'Mon dossier');
  await expect(ecran(page).getByRole('status')).toHaveText('Envoyé');
  await expect(ecran(page).getByText('Moqueries')).toHaveCount(0);
  await bouton(page, 'Effacer de ce téléphone').click();
  await image(page, '11-effacer');
  await page.getByRole('button', { name: 'Effacer', exact: true }).click();

  // Référent, étapes 5 à 8.
  await ouvrirEspace(page);
  await ecran(page).getByLabel('Phrase secrète').fill('une mauvaise phrase tout à fait fausse');
  await bouton(page, 'Déverrouiller').click();
  await expect(ecran(page).getByText('Phrase incorrecte.')).toBeVisible();
  await ecran(page).getByLabel('Phrase secrète').fill(`  ${PHRASE} `);
  await bouton(page, 'Déverrouiller').click();
  await expect(bouton(page, /Dossier .* Danger signalé/)).toBeVisible();
  await image(page, '26-dossiers');
  await bouton(page, /Dossier .* Danger signalé/).click();
  await expect(ecran(page).getByText('Je suis témoin. Moqueries ou insultes.')).toBeVisible();
  await bouton(page, /Photo/).click();
  await expect.poll(() => ecran(page).locator('img.apercu').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(2400);
  await bouton(page, /Son/).click();
  await bouton(page, /Vidéo/).click();
  await expect.poll(() => ecran(page).locator('video').evaluate((v: HTMLVideoElement) => v.videoWidth)).toBeGreaterThan(0);
  await expect.poll(() => ecran(page).locator('audio').evaluate((a: HTMLAudioElement) => a.readyState)).toBeGreaterThan(0);
  await image(page, '27-lire');
  await bouton(page, 'Répondre').click();
  await bouton(page, /Merci de m’avoir écrit/).click();
  await image(page, '28-repondre');
  await bouton(page, 'Envoyer').click();
  await expect(ecran(page).locator('.bulle.moi')).toContainText('Merci de m’avoir écrit');
  await bouton(page, 'Verrouiller').click();
  await bouton(page, 'Quitter l’espace').click();

  // Étudiant, étapes 9 et 10.
  await reprendre(page, code);
  await expect(ecran(page).getByRole('status')).toHaveText('Réponse reçue');
  await expect(ecran(page).locator('.bulle').last()).toContainText('Je prends votre message au sérieux');
  await bouton(page, 'Oui, je suis en sécurité.').click();
  await image(page, '10-dossier');
  await bouton(page, 'Envoyer').click();
  await expect(ecran(page).locator('.bulle.moi').last()).toHaveText('Oui, je suis en sécurité.');
  await bouton(page, 'Effacer de ce téléphone').click();
  await page.getByRole('button', { name: 'Effacer', exact: true }).click();

  // Référent, étape 9, puis réouverture par l'étudiant.
  await ouvrirEspace(page);
  await ecran(page).getByLabel('Phrase secrète').fill(PHRASE);
  await bouton(page, 'Déverrouiller').click();
  await bouton(page, /1 message à lire/).click();
  await bouton(page, 'Clôturer le dossier').click();
  await image(page, '29-cloturer');
  await page.getByRole('button', { name: 'Clôturer', exact: true }).click();
  await expect(ecran(page).getByText('Aucun dossier à traiter')).toBeVisible();
  await bouton(page, 'Clos').click();
  await expect(bouton(page, /Clos le/)).toBeVisible();
  await bouton(page, 'Verrouiller').click();
  await bouton(page, 'Quitter l’espace').click();
  await reprendre(page, code);
  await expect(ecran(page).getByRole('status')).toHaveText('Clos');
  await ecran(page).getByLabel('Votre message').fill('Cela recommence.');
  await bouton(page, 'Envoyer').click();
  await expect(ecran(page).getByRole('status')).toHaveText('Envoyé');
});

test('restauration sur un autre téléphone, avec le code de secours', async ({ page }) => {
  await jusquauCode(page, 'douala', /Mme Anne Modèle/, 'Un message pour la titulaire de Douala.');
  await bouton(page, 'Continuer').click();
  await bouton(page, 'Continuer sans fichier').click();
  await envoyer(page);
  await ouvrirEspace(page);
  await bouton(page, 'Restaurer mes dossiers').click();
  await bouton(page, 'utiliser le code d’exemple').click();
  await choisirPhrase(page);
  await image(page, '30-restaurer');
  await bouton(page, 'Restaurer').click();
  await bouton(page, /Nouveau/).click();
  await expect(ecran(page).getByText('Un message pour la titulaire de Douala.')).toBeVisible();
});

test('réseau coupé : rien n’est perdu, un seul dossier est créé', async ({ page, context }) => {
  await jusquauCode(page, 'ueb', /titulaire/, 'Texte gardé pendant la coupure.');
  await bouton(page, 'Continuer').click();
  await bouton(page, 'Continuer sans fichier').click();
  const code = (await ecran(page).locator('.code').innerText()).replace(/\s/g, '');
  await ecran(page).getByLabel('Recopiez votre code').fill(code);
  // Dans l'APK, cet écran est déjà sur le téléphone ; dans un navigateur, il faut l'avoir chargé avant la coupure.
  await bouton(page, 'Urgence').click();
  await titre(page, /Besoin d’aide/);
  await bouton(page, 'Retour').click();
  await context.setOffline(true);
  await bouton(page, 'Envoyer le signalement').click();
  await expect(ecran(page).getByText('L’envoi n’a pas abouti')).toBeVisible();
  await bouton(page, 'Urgence').click();
  await titre(page, /Besoin d’aide/);
  await image(page, '12-urgence');
  expect(await ecran(page).getByRole('link').evaluateAll((l) => l.map((x) => x.getAttribute('href')))).toEqual(['tel:117', 'tel:113', 'tel:119', 'tel:118']);
  await bouton(page, 'Retour').click();
  await context.setOffline(false);
  await bouton(page, 'Réessayer').click();
  await titre(page, 'Votre message est parti.');
});

test('quitter prévient, puis efface le texte', async ({ page }) => {
  await jusquauCode(page, 'ueb', /titulaire/, 'Un début de récit.');
  for (let i = 0; i < 3; i++) await bouton(page, 'Retour').click();
  await page.getByRole('button', { name: 'Rester' }).click();
  await titre(page, 'Où étudiez-vous ?');
  await bouton(page, 'Retour').click();
  await page.getByRole('button', { name: 'Quitter', exact: true }).click();
  await titre(page, 'Révélez les faits, pas votre nom.');
  await bouton(page, 'Faire un signalement').click();
  await expect(bouton(page, 'Continuer')).toBeDisabled();
});

test('codes faux : même message, puis blocage après vingt essais', async ({ page }) => {
  await bouton(page, 'Commencer').click();
  await bouton(page, 'Reprendre avec mon code').click();
  for (let i = 0; i < 20; i++) {
    await ecran(page).getByLabel('Votre code').fill(`00000${i.toString(20)}`.replace('i', 'x'));
    await bouton(page, 'Ouvrir mon dossier').click();
    await expect(ecran(page).getByText('Code incorrect ou dossier supprimé.')).toBeVisible();
  }
  await ecran(page).getByLabel('Votre code').fill('ZZZZZZ');
  await bouton(page, 'Ouvrir mon dossier').click();
  await expect(ecran(page).getByText('Trop de codes faux')).toBeVisible();
});

test('l’espace se verrouille après 2 minutes et rend le brouillon', async ({ page }) => {
  await jusquauCode(page, 'ueb', /titulaire/, 'Message pour tester le brouillon.');
  await bouton(page, 'Continuer').click();
  await bouton(page, 'Continuer sans fichier').click();
  await envoyer(page);
  await page.clock.install();
  await ouvrirEspace(page);
  await bouton(page, 'Restaurer mes dossiers').click();
  await bouton(page, 'utiliser le code d’exemple').click();
  await choisirPhrase(page);
  await bouton(page, 'Restaurer').click();
  await bouton(page, /Nouveau/).click();
  await bouton(page, 'Répondre').click();
  await ecran(page).getByLabel('Votre réponse').fill('Brouillon à retrouver');
  await page.clock.fastForward(119_000);
  await titre(page, 'Votre réponse');
  await page.clock.fastForward(2_000);
  await titre(page, 'Espace référent');
  await expect(page.getByText('Brouillon à retrouver')).toHaveCount(0);
  await ecran(page).getByLabel('Phrase secrète').fill(PHRASE);
  await bouton(page, 'Déverrouiller').click();
  await bouton(page, /En cours/).click();
  await bouton(page, 'Répondre').click();
  await expect(ecran(page).getByLabel('Votre réponse')).toHaveValue('Brouillon à retrouver');
});

test('rien en clair n’est écrit sur le téléphone', async ({ page }) => {
  await jusquauCode(page, 'ueb', /titulaire/, 'SECRET-A-NE-PAS-TROUVER');
  await bouton(page, 'Continuer').click();
  await bouton(page, 'Continuer sans fichier').click();
  const code = await envoyer(page);
  const stocke = await page.evaluate(async () => {
    const base = await new Promise<IDBDatabase>((oui) => { const r = indexedDB.open('reveal-serveur-simule'); r.onsuccess = () => oui(r.result); });
    const dossiers = await new Promise<any[]>((oui) => { const r = base.transaction('dossiers').objectStore('dossiers').getAll(); r.onsuccess = () => oui(r.result); });
    const brut = dossiers.map((d) => Object.values(d).concat(d.messages.map((m: any) => m.corps)).map((v) => v instanceof Uint8Array ? new TextDecoder('latin1').decode(v) : String(v)).join('|')).join('|');
    return brut + JSON.stringify(localStorage) + JSON.stringify(sessionStorage) + location.href;
  });
  expect(stocke.length).toBeGreaterThan(1000);
  expect(stocke).not.toContain('SECRET');
  expect(stocke).not.toContain(code);
});

test('changer de dossier garde chaque brouillon', async ({ page }) => {
  for (const texte of ['Premier dossier de test.', 'Second dossier de test.']) {
    await page.goto('/');
    await jusquauCode(page, 'ueb', /titulaire/, texte);
    await bouton(page, 'Continuer').click();
    await bouton(page, 'Continuer sans fichier').click();
    await envoyer(page);
  }
  await ouvrirEspace(page);
  await bouton(page, 'Restaurer mes dossiers').click();
  await bouton(page, 'utiliser le code d’exemple').click();
  await choisirPhrase(page);
  await bouton(page, 'Restaurer').click();
  for (const [texte, brouillon] of [['Second', 'Brouillon A'], ['Premier', 'Brouillon B']]) {
    await bouton(page, /Nouveau/).first().click();
    await expect(ecran(page).getByText(`${texte} dossier de test.`)).toBeVisible();
    await bouton(page, 'Répondre').click();
    await expect(ecran(page).getByLabel('Votre réponse')).toHaveValue('');
    await ecran(page).getByLabel('Votre réponse').fill(brouillon);
    await bouton(page, 'Retour').click();
    await bouton(page, 'Retour').click();
    await titre(page, 'Dossiers');
  }
  await bouton(page, /En cours/).last().click();
  await expect(ecran(page).getByText('Premier dossier de test.')).toBeVisible();
  await bouton(page, 'Répondre').click();
  await expect(ecran(page).getByLabel('Votre réponse')).toHaveValue('Brouillon B');
});
