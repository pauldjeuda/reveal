/** Inscrit dans l'application fabriquée l'adresse du serveur et la clé publique de l'administrateur. */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const source = process.argv[2] ?? 'reveal.config.json';
const { adresse, cleAnnuaire } = JSON.parse(readFileSync(source, 'utf8'));
/** Une adresse sans HTTPS n'est acceptée que pour les essais, sur la machine elle-même. */
const permise = process.env['REVEAL_ESSAI'] ? /^http:\/\/localhost:\d+$/ : /^https:\/\/[a-z0-9.-]+(:\d+)?$/;
if (!permise.test(adresse) || Buffer.from(cleAnnuaire, 'base64url').length !== 32) {
  console.error(`${source} n’est pas rempli. Lancez « npm run installer » sur la machine qui servira de serveur.`);
  process.exit(1);
}
let adresses = 0;
let cles = 0;
for (const nom of readdirSync('www').filter((n) => /\.(js|html)$/.test(n))) {
  const chemin = join('www', nom);
  const texte = readFileSync(chemin, 'utf8');
  adresses += texte.split('https://adresse-du-serveur.invalid').length - 1;
  cles += texte.split('CLE_PUBLIQUE_DE_L_ADMINISTRATEUR').length - 1;
  writeFileSync(chemin, texte.replaceAll('https://adresse-du-serveur.invalid', adresse).replaceAll('CLE_PUBLIQUE_DE_L_ADMINISTRATEUR', cleAnnuaire));
}
if (adresses < 2 || !cles) throw new Error('Configuration introuvable dans www : relancez la fabrication.');
console.log(`Application reliée à ${adresse}`);
