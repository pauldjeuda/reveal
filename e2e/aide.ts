import { Page, expect } from '@playwright/test';

export const QR = 'docs/design/qr-demo.png';
export const PHRASE = 'le fleuve coule vers la mer';

/** Scanne l'affiche de démonstration par importation d'image, puis choisit le référent titulaire. */
export async function versRecit(page: Page): Promise<void> {
  await page.goto('/accueil');
  await page.getByRole('button', { name: 'Faire un signalement' }).click();
  await expect(page).toHaveURL(/signaler\/affiche/);
  await page.locator('input[type=file]').first().setInputFiles(QR);
  await expect(page).toHaveURL(/signaler\/referent/, { timeout: 10_000 });
  await page.getByRole('radio', { name: /titulaire/i }).click();
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page).toHaveURL(/signaler\/recit/);
}

/** Lit le code affiché sur E6 (cases séparées). */
export async function lireCode(page: Page): Promise<string> {
  const cases = await page.locator('rv-code-affiche .case').allInnerTexts();
  return cases.join('').replace(/\s/g, '');
}

export async function recopier(page: Page, code: string): Promise<void> {
  await page.locator('rv-code-saisie input').first().click();
  await page.keyboard.type(code);
}

export async function deverrouiller(page: Page): Promise<void> {
  await page.goto('/referent');
  await page.locator('input').fill(PHRASE);
  await page.getByRole('button', { name: 'Déverrouiller' }).click();
  await expect(page).toHaveURL(/referent\/dossiers/, { timeout: 10_000 });
}

export async function stockage(page: Page): Promise<string> {
  return page.evaluate(async () => {
    const dbs = (await indexedDB.databases?.()) ?? [];
    return JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage }, bases: dbs.map((d) => d.name) });
  });
}
