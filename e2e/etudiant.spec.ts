import { expect, test } from '@playwright/test';
import { lireCode, recopier, stockage, versRecit } from './aide';

const RECIT = 'Depuis la rentrée, on se moque de moi tous les jours dans la cour.';

test.describe('étudiant', () => {
  test('parcours A : premier signalement, avec un échec puis un nouvel essai (#echec)', async ({ page }) => {
    await versRecit(page);
    await page.locator('textarea').fill(`${RECIT} #echec`);
    await page.getByRole('button', { name: 'Continuer' }).click();
    await expect(page).toHaveURL(/signaler\/code/);
    const code = await lireCode(page);
    expect(code).toHaveLength(6);
    await recopier(page, code);
    await page.getByRole('button', { name: /Envoyer/ }).click();
    await expect(page.getByText('Votre message n’est pas parti.')).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: /Réessayer/ }).click();
    await expect(page.getByRole('heading', { name: 'Votre message est parti.' })).toBeVisible({ timeout: 20_000 });
    // Le code ouvre bien un seul dossier, et rien de sensible n'est resté dans le stockage du navigateur.
    const s = await stockage(page);
    expect(s).not.toContain(code);
    expect(s).not.toContain('moque');
    await page.getByRole('button', { name: 'Terminer' }).click();
    await page.getByRole('button', { name: 'Reprendre avec mon code' }).click();
    await recopier(page, code);
    await page.getByRole('button', { name: 'Ouvrir mon dossier' }).click();
    await expect(page).toHaveURL(/\/dossier$/);
    await expect(page.getByText('moque')).toHaveCount(1);
  });

  test('parcours A : un mauvais code recopié bloque le bouton', async ({ page }) => {
    await versRecit(page);
    await page.locator('textarea').fill(RECIT);
    await page.getByRole('button', { name: 'Continuer' }).click();
    await recopier(page, '000000');
    await expect(page.getByText('Ce n’est pas le même code.')).toBeVisible();
    await expect(page.getByRole('button', { name: /Envoyer/ })).toBeDisabled();
  });

  test('parcours B : reprendre avec le code de démonstration, répondre, mauvais codes puis pause', async ({ page }) => {
    await page.goto('/reprendre');
    for (let i = 1; i <= 4; i++) {
      await page.locator('rv-code-saisie input').first().click();
      await page.keyboard.type('ZZZZZ' + i);
      await page.getByRole('button', { name: 'Ouvrir mon dossier' }).click();
      await expect(page.getByText(`Il reste ${5 - i} essai`, { exact: false })).toBeVisible();
    }
    await page.locator('rv-code-saisie input').first().click();
    await page.keyboard.type('ZZZZZ5');
    await page.getByRole('button', { name: 'Ouvrir mon dossier' }).click();
    await expect(page.getByText(/Nouvel essai possible dans \d+ secondes/)).toBeVisible();
    await page.reload();
    await page.locator('rv-code-saisie input').first().click();
    await page.keyboard.type('K7Q2MX');
    await page.getByRole('button', { name: 'Ouvrir mon dossier' }).click();
    await expect(page).toHaveURL(/\/dossier$/);
    await expect(page.getByText('Savez-vous où ces photos sont publiées')).toBeVisible();
    await page.locator('textarea').fill('Sur un groupe de messagerie.');
    await page.getByRole('button', { name: 'Envoyer' }).click();
    await expect(page.getByText('Sur un groupe de messagerie.')).toBeVisible();
    await expect(page.getByText('Envoi…')).toBeHidden({ timeout: 8_000 });
  });

  test('parcours D : Urgence conserve le texte en cours', async ({ page }) => {
    await versRecit(page);
    await page.locator('textarea').fill(RECIT);
    await page.getByRole('button', { name: 'Urgence' }).click();
    await expect(page).toHaveURL(/urgence/);
    await page.getByRole('button', { name: 'Retour' }).click();
    await expect(page.locator('textarea')).toHaveValue(RECIT);
  });

  test('F1 : quitter sans envoyer demande confirmation, retour = continuer à écrire', async ({ page }) => {
    await versRecit(page);
    await page.locator('textarea').fill(RECIT);
    await page.getByRole('button', { name: 'Retour' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.waitForTimeout(500);
    await page.evaluate(() => history.back()); // le retour système vaut « Continuer à écrire »
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.locator('textarea')).toHaveValue(RECIT);
  });

  test('F4 : effacer ce téléphone vide tout et ramène à la bienvenue', async ({ page }) => {
    await page.goto('/reprendre');
    await page.locator('rv-code-saisie input').first().click();
    await page.keyboard.type('K7Q2MX');
    await page.getByRole('button', { name: 'Ouvrir mon dossier' }).click();
    await page.getByRole('button', { name: 'Effacer de ce téléphone' }).click();
    await page.getByRole('button', { name: 'Effacer', exact: true }).click();
    await expect(page).toHaveURL(/bienvenue/, { timeout: 10_000 });
    const s = JSON.parse(await stockage(page));
    expect(s.session).toEqual({});
    expect(JSON.stringify(s.local)).not.toMatch(/K7Q2MX|photos/);
  });

  test('le bouton Urgence est absent de E0, E1, E5a, E5b, E10 et présent ailleurs', async ({ page }) => {
    await page.goto('/bienvenue');
    await expect(page.getByRole('button', { name: 'Urgence' })).toHaveCount(0);
    await page.goto('/accueil');
    await expect(page.getByRole('button', { name: 'Urgence' })).toBeVisible();
    await page.goto('/urgence');
    await expect(page.getByRole('button', { name: 'Urgence', exact: true })).toHaveCount(0);
  });
});
