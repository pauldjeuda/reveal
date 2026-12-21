import { expect, test } from '@playwright/test';
import { deverrouiller, versRecit } from './aide';

/** Retour système, une fois l'écran en place (comme le ferait une personne). */
const retour = async (page: import('@playwright/test').Page) => {
  await page.waitForTimeout(500);
  await page.evaluate(() => history.back());
};

test.describe('bouton retour du système', () => {
  test('E3 → E2', async ({ page }) => {
    await page.goto('/accueil');
    await page.getByRole('button', { name: 'Faire un signalement' }).click();
    await retour(page);
    await expect(page).toHaveURL(/accueil/);
  });
  test('E5 vide → E4, E5 avec texte → fenêtre F1, E6 → E5', async ({ page }) => {
    await versRecit(page);
    await retour(page);
    await expect(page).toHaveURL(/signaler\/referent/);
    await page.getByRole('button', { name: 'Continuer' }).click();
    await page.locator('textarea').fill('Un récit assez long pour continuer.');
    await retour(page);
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: /Continuer à écrire/ }).click();
    await page.getByRole('button', { name: 'Continuer', exact: true }).click();
    await expect(page).toHaveURL(/signaler\/code/);
    await retour(page);
    await expect(page).toHaveURL(/signaler\/recit/);
  });
  test('E8 → E2 ; E9 → E2 et la mémoire est vidée', async ({ page }) => {
    await page.goto('/reprendre');
    await retour(page);
    await expect(page).toHaveURL(/accueil/);
    await page.getByRole('button', { name: 'Reprendre avec mon code' }).click();
    await page.locator('rv-code-saisie input').first().click();
    await page.keyboard.type('K7Q2MX');
    await page.getByRole('button', { name: 'Ouvrir mon dossier' }).click();
    await expect(page).toHaveURL(/\/dossier$/);
    await retour(page);
    await expect(page).toHaveURL(/accueil/);
    await page.goto('/dossier');
    await expect(page).toHaveURL(/reprendre/);
  });
  test('E10 et E11 ramènent à l’écran d’où l’on vient', async ({ page }) => {
    await page.goto('/accueil');
    await page.getByRole('button', { name: 'Urgence' }).click();
    await retour(page);
    await expect(page).toHaveURL(/accueil/);
    await page.getByRole('button', { name: 'Ce que Reveal protège' }).click();
    await expect(page).toHaveURL(/protection/);
    await retour(page);
    await expect(page).toHaveURL(/accueil/);
  });
  test('R1 → E2 ; R3 → E2 ; R6 → R5 ; R7 → R5 ; R5 verrouille et mène à R3', async ({ page }) => {
    await page.goto('/referent/activation');
    await retour(page);
    await expect(page).toHaveURL(/accueil/);
    await deverrouiller(page);
    await page.locator('li button').first().click();
    await retour(page);
    await expect(page).toHaveURL(/referent\/dossiers$/);
    await page.getByRole('button', { name: 'Paramètres' }).click();
    await retour(page);
    await expect(page).toHaveURL(/referent\/dossiers$/);
    await retour(page);
    await expect(page).toHaveURL(/\/referent$/);
    await retour(page);
    await expect(page).toHaveURL(/accueil/);
  });
});
