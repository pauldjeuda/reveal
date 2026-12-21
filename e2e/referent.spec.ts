import { expect, test } from '@playwright/test';
import { PHRASE, deverrouiller, lireCode, recopier } from './aide';

test.describe('référent', () => {
  test('parcours F : première activation, code de secours, empreinte, liste vide', async ({ page }) => {
    await page.goto('/referent/activation');
    const champs = page.locator('input');
    await champs.nth(0).fill('ACT4VE');
    await champs.nth(1).fill('le fleuve coule');
    await expect(page.getByText('Il manque 2 mots.')).toBeVisible();
    await champs.nth(1).fill(PHRASE);
    await champs.nth(2).fill('autre chose');
    await champs.nth(2).blur();
    await expect(page.getByText('Les deux phrases sont différentes.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Activer' })).toBeDisabled();
    await champs.nth(2).fill(PHRASE);
    await page.getByRole('button', { name: 'Activer' }).click();
    await expect(page).toHaveURL(/code-secours/);
    const code = await lireCode(page);
    expect(code).toHaveLength(6);
    await page.waitForTimeout(500);
    await page.evaluate(() => history.back()); // retour bloqué
    await expect(page).toHaveURL(/code-secours/);
    await expect(page.getByRole('button', { name: 'Continuer' })).toBeDisabled();
    await recopier(page, code);
    await page.getByRole('button', { name: 'Continuer' }).click();
    await expect(page).toHaveURL(/parametres/);
    await expect(page.getByText('4F2A')).toBeVisible();
    await page.getByRole('button', { name: 'Retour aux dossiers' }).click();
    await expect(page).toHaveURL(/referent\/dossiers/);
  });

  test('code d’activation incorrect', async ({ page }) => {
    await page.goto('/referent/activation');
    const champs = page.locator('input');
    await champs.nth(0).fill('FAUX00');
    await champs.nth(1).fill(PHRASE);
    await champs.nth(2).fill(PHRASE);
    await page.getByRole('button', { name: 'Activer' }).click();
    await expect(page.getByText('Code incorrect ou expiré.')).toBeVisible();
  });

  test('R3 : phrase incorrecte, champ vidé, attente à partir du 4e échec', async ({ page }) => {
    await page.goto('/referent');
    for (let i = 1; i <= 3; i++) {
      await page.locator('input').fill(`mauvaise ${i}`);
      await page.getByRole('button', { name: 'Déverrouiller' }).click();
      await expect(page.getByText('Phrase incorrecte.')).toBeVisible();
      await expect(page.locator('input')).toHaveValue('');
    }
    await expect(page.getByText(/Nouvel essai possible/)).toHaveCount(0);
    await page.locator('input').fill('mauvaise 4');
    await page.getByRole('button', { name: 'Déverrouiller' }).click();
    await expect(page.getByText(/Nouvel essai possible dans \d+ secondes/)).toBeVisible();
    await page.locator('input').fill(PHRASE);
    await expect(page.getByRole('button', { name: 'Déverrouiller' })).toBeDisabled();
  });

  test('parcours G : lire, répondre, clôturer puis annuler, rouvrir', async ({ page }) => {
    await deverrouiller(page);
    // Tri : le dossier nouveau en tête, jamais d'extrait de message dans la liste.
    const lignes = page.locator('li button');
    await expect(lignes.first()).toContainText('A41F');
    await expect(page.locator('body')).not.toContainText('Depuis la rentrée');
    await page.getByRole('radio', { name: 'Clos' }).click();
    await expect(lignes).toHaveCount(1);
    await page.getByRole('radio', { name: 'Tous' }).click();
    await expect(lignes).toHaveCount(5);
    await expect(lignes.first()).toContainText('A41F');
    await lignes.first().click();
    await expect(page.getByText('Personne anonyme')).toBeVisible();
    await page.locator('textarea').fill('Merci de m’avoir écrit.');
    await page.getByRole('button', { name: 'Envoyer' }).click();
    await expect(page.getByText('Merci de m’avoir écrit.')).toBeVisible();
    await page.getByRole('button', { name: 'Clôturer le dossier' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: 'Laisser ouvert' }).click();
    await page.getByRole('button', { name: 'Clôturer le dossier' }).click();
    await page.getByRole('button', { name: 'Clôturer', exact: true }).click();
    await expect(page).toHaveURL(/referent\/dossiers$/);
    await expect(page.getByText('Dossier clos.')).toBeVisible();
    await page.getByRole('button', { name: 'Annuler' }).click();
    await expect(page.getByRole('radio', { name: 'Clos' })).toBeVisible();
    // Dossier clos : rouvrir sans fenêtre de confirmation.
    await page.getByRole('radio', { name: 'Clos' }).click();
    await expect(lignes).toHaveCount(1);
    await lignes.first().click();
    await expect(page.getByText(/Suppression automatique dans \d+ jours/)).toBeVisible();
    await page.getByRole('button', { name: 'Rouvrir le dossier' }).click();
    await expect(page.getByRole('button', { name: 'Clôturer le dossier' })).toBeVisible();
  });

  test('verrouiller avec une réponse en cours demande confirmation, puis vide la mémoire', async ({ page }) => {
    await deverrouiller(page);
    await page.locator('li button').first().click();
    await page.locator('textarea').fill('brouillon');
    await page.getByRole('button', { name: 'Verrouiller', exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: 'Garder la réponse' }).click();
    await expect(page.locator('textarea')).toHaveValue('brouillon');
    await page.getByRole('button', { name: 'Verrouiller', exact: true }).click();
    await page.getByRole('button', { name: 'Verrouiller et perdre la réponse' }).click();
    await expect(page).toHaveURL(/\/referent$/);
    await page.goto('/referent/dossiers'); // garde : retour à R3 (rechargement = mémoire vide)
    await expect(page).toHaveURL(/\/referent$/);
  });

  test('verrouillage après 2 minutes d’inactivité (horloge simulée)', async ({ page }) => {
    await page.clock.install();
    await deverrouiller(page);
    await page.clock.fastForward(119_000);
    await expect(page).toHaveURL(/referent\/dossiers/);
    await page.clock.fastForward(3_000);
    await expect(page).toHaveURL(/\/referent$/);
  });

  test('parcours H : restaurer avec le code de secours puis choisir une nouvelle phrase', async ({ page }) => {
    await page.goto('/referent');
    await page.getByRole('button', { name: 'Restaurer mes dossiers' }).click();
    await page.locator('rv-code-saisie input').first().click();
    await page.keyboard.type('V8HN4T');
    await page.getByRole('button', { name: 'Continuer' }).click();
    await expect(page).toHaveURL(/nouvelle-phrase/);
    const champs = page.locator('input');
    await champs.nth(0).fill('une toute nouvelle phrase secrète ici');
    await champs.nth(1).fill('une toute nouvelle phrase secrète ici');
    await page.getByRole('button', { name: 'Enregistrer et ouvrir' }).click();
    await expect(page).toHaveURL(/referent\/dossiers/);
  });

  test('R7 : le code de secours se vérifie sans jamais s’afficher', async ({ page }) => {
    await deverrouiller(page);
    await page.getByRole('button', { name: 'Paramètres' }).click();
    await page.getByRole('button', { name: 'Vérifier mon code de secours' }).click();
    await page.locator('rv-code-saisie input').first().click();
    await page.keyboard.type('V8HN4T');
    await page.getByRole('button', { name: 'Vérifier', exact: true }).click();
    await expect(page.getByText('C’est le bon code.')).toBeVisible();
    await expect(page.locator('body')).not.toContainText('V8HN4T');
  });
});
