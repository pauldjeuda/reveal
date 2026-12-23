/**
 * Prépare cette machine à servir Reveal : `npm run installer`.
 * - Avec une copie de serveur/donnees : reprend le serveur existant, à la même adresse, sans toucher aux téléphones.
 * - `npm run installer -- nouveau` : crée un Reveal neuf, avec de nouvelles clés. Il faudra un nouvel APK.
 * - `npm run installer -- autre-adresse` : garde les données, mais accepte une autre adresse. Il faudra un nouvel APK.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { setTimeout as attendre } from 'node:timers/promises';
import { clePublique, nouveauSecours } from './cles.ts';

const PORT = 3000;
const donnees = process.env['REVEAL_DONNEES'] ?? join(import.meta.dirname, 'donnees');
const secrets = join(donnees, 'secrets.json');
const config = process.env['REVEAL_CONFIG'] ?? join(import.meta.dirname, '..', 'reveal.config.json');
const ADMINISTRATEUR = 'Sous Windows, ouvrez le terminal par un clic droit, « Exécuter en tant qu’administrateur », puis relancez « npm run installer ».';
const lire = (fichier: string) => (existsSync(fichier) ? JSON.parse(readFileSync(fichier, 'utf8')) : null);
const options = process.argv.slice(2);
const adresseDonnee = options.find((o) => o.startsWith('http'));
/** Le Reveal auquel l'application déjà installée sur les téléphones est liée, et les clés présentes sur cette machine. */
const connu: { adresse: string; cleAnnuaire: string } = { adresse: '', cleAnnuaire: '', ...lire(config) };
const presents = lire(secrets);
const arreter = (message: string): never => { console.error(`\n${message}\n`); process.exit(1); };

/** Nom public de cette machine chez Tailscale, vide si elle n'est pas connectée. */
function nomPublic(programme: string): string {
  try {
    const etat = JSON.parse(execFileSync(programme, ['status', '--json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
    return etat.BackendState === 'Running' ? etat.Self.DNSName.replace(/\.$/, '') : '';
  } catch { return ''; }
}

/** Donne à cette machine le nom demandé chez Tailscale, puis attend qu'il soit pris en compte. */
async function nommer(programme: string, voulu: string, reussi: (nom: string) => boolean): Promise<string> {
  spawnSync(programme, ['set', `--hostname=${voulu}`], { stdio: 'inherit' });
  let nom = '';
  for (let essai = 0; essai < 20 && !reussi(nom); essai++) {
    await attendre(1000);
    nom = nomPublic(programme);
  }
  return nom;
}

/** Adresse HTTPS fixe donnée par Tailscale à cette machine, ou adresse fournie : npm run installer -- https://mon-adresse */
async function trouverAdresse(): Promise<string> {
  if (adresseDonnee) return /^https:\/\/[a-z0-9.-]+$/.test(adresseDonnee) ? adresseDonnee : arreter('L’adresse doit ressembler à https://mon-serveur.exemple.cm, sans / à la fin.');
  const programme = ['tailscale', 'C:\\Program Files\\Tailscale\\tailscale.exe', '/Applications/Tailscale.app/Contents/MacOS/Tailscale']
    .find((p) => spawnSync(p, ['version'], { stdio: 'ignore' }).status === 0);
  if (!programme) return arreter('Tailscale n’est pas installé. Téléchargez-le sur https://tailscale.com/download, connectez-vous, puis relancez « npm run installer ».');
  let nom = nomPublic(programme);
  if (!nom) return arreter('Tailscale est installé mais pas connecté. Ouvrez-le, connectez-vous, puis relancez « npm run installer ».');
  const attendu = presents && !options.includes('autre-adresse') ? connu.adresse.replace('https://', '') : '';
  if (attendu.endsWith('.ts.net') && nom !== attendu) {
    // Reprise : les téléphones ne connaissent que l'ancienne adresse, cette machine doit donc la porter.
    const [voulu, ...reste] = attendu.split('.');
    const reseau = reste.join('.');
    if (!nom.endsWith(`.${reseau}`)) return arreter(`Cet ordinateur est connecté à un autre réseau Tailscale que celui de Reveal.\n  Réseau attendu : ${reseau}\n  Réseau actuel  : ${nom.split('.').slice(1).join('.')}\nDemandez une invitation au propriétaire du réseau, connectez-vous à ce réseau, puis relancez « npm run installer ».`);
    nom = await nommer(programme, voulu!, (n) => n === attendu);
    if (nom !== attendu) return arreter(`L’adresse ${attendu} appartient encore à l’ancien serveur. Cette machine s’appelle « ${nom.split('.')[0]} ».
Si l’ancien serveur est bien arrêté, ouvrez https://login.tailscale.com/admin/machines, puis avec le menu « … », « Edit machine name » :
  1. renommez l’ancienne machine « ${voulu} » en « ${voulu}-ancien » ;
  2. renommez cette machine « ${nom.split('.')[0]} » en « ${voulu} ».
Relancez ensuite « npm run installer ».`);
  } else if (!attendu && !nom.startsWith('reveal')) {
    // L'adresse est publique : elle ne doit pas porter le nom de l'ordinateur, souvent celui de son propriétaire.
    nom = await nommer(programme, 'reveal', (n) => n.startsWith('reveal'));
    if (!nom.startsWith('reveal')) return arreter(`Cette machine n’a pas pu être nommée « reveal » dans Tailscale.\n${ADMINISTRATEUR}`);
  }
  console.log('Ouverture de l’adresse publique. Si Tailscale affiche un lien, ouvrez-le et acceptez.');
  if (spawnSync(programme, ['funnel', '--bg', `${PORT}`], { stdio: 'inherit' }).status !== 0) return arreter(`Tailscale n’a pas pu ouvrir l’adresse publique. Suivez le message affiché au-dessus.\n${ADMINISTRATEUR}`);
  return `https://${nom}`;
}

if (presents && options.includes('nouveau')) arreter(`Cette machine contient déjà les données d’un Reveal. Rien n’a été effacé.\nPour en créer un neuf, déplacez d’abord ce dossier ailleurs :\n  ${donnees}`);
if (!presents && connu.cleAnnuaire && !options.includes('nouveau')) arreter(`Ce dossier appartient à un Reveal déjà en service, mais ses données ne sont pas sur cette machine.

Pour remplacer son serveur, copiez d’abord son dossier serveur/donnees, en entier, ici :
  ${donnees}
Puis relancez « npm run installer ».

Pour créer un Reveal neuf, sans rapport avec le premier :  npm run installer -- nouveau
Les téléphones devront alors installer un nouvel APK.`);
if (presents && connu.cleAnnuaire && presents.cleAnnuaire !== connu.cleAnnuaire) arreter('Les données de serveur/donnees viennent d’un autre Reveal que celui de reveal.config.json : l’application les refuserait. Vérifiez la copie.');

const adresse = await trouverAdresse();
if (presents) {
  const { cleAnnuaire } = presents;
  writeFileSync(config, `${JSON.stringify({ adresse, cleAnnuaire }, null, 2)}\n`);
  console.log(`
Cette machine est prête à servir Reveal. Les données présentes n’ont pas été touchées.

adresse     : ${adresse}
cleAnnuaire : ${cleAnnuaire}

${adresse === connu.adresse ? 'L’adresse n’a pas changé : les téléphones n’ont rien à faire.' : 'L’adresse a changé : il faut fabriquer un nouvel APK et l’installer sur les téléphones.'}
Lancez maintenant :  npm run serveur
`);
  process.exit(0);
}

const secours = nouveauSecours();
const cleAnnuaire = clePublique(secours, 'annuaire');
mkdirSync(donnees, { recursive: true });
writeFileSync(secrets, JSON.stringify({
  poivre: randomBytes(32).toString('base64url'),
  cleCasier: randomBytes(32).toString('base64url'),
  adminConnexion: clePublique(secours, 'connexion'),
  cleAnnuaire,
}), { mode: 0o600, flag: 'wx' });
writeFileSync(config, `${JSON.stringify({ adresse, cleAnnuaire }, null, 2)}\n`);

console.log(`
================================================================
  CODE DE SECOURS DE L’ADMINISTRATEUR

      ${secours.match(/.{4}/g)!.join('  ')}

  Écrivez-le sur papier. Il ouvre l’espace administrateur.
  Il n’est enregistré nulle part et ne sera plus jamais affiché.
  Ne l’envoyez à personne, ne le photographiez pas.
================================================================
`);
const clavier = createInterface({ input: process.stdin, output: process.stdout });
await clavier.question('Quand il est noté, appuyez sur Entrée : il sera effacé de l’écran. ');
clavier.close();
// Écran et historique : console.clear() ne fait rien dans Git Bash.
process.stdout.write('\x1b[2J\x1b[3J\x1b[H');
console.log(`Reveal est installé sur cette machine.

Ces deux valeurs relient l’application à votre serveur. Elles sont publiques :

adresse     : ${adresse}
cleAnnuaire : ${cleAnnuaire}

Elles sont aussi dans reveal.config.json. Envoyez-les pour fabriquer l’APK, puis lancez :  npm run serveur
`);
