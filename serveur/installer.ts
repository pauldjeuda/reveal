/** Prépare cette machine à servir Reveal : `npm run installer`. À lancer une seule fois. */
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
const arreter = (message: string): never => { console.error(`\n${message}\n`); process.exit(1); };

/** Nom public de cette machine chez Tailscale, vide si elle n'est pas connectée. */
function nomPublic(programme: string): string {
  try {
    const etat = JSON.parse(execFileSync(programme, ['status', '--json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
    return etat.BackendState === 'Running' ? etat.Self.DNSName.replace(/\.$/, '') : '';
  } catch { return ''; }
}

/** Adresse HTTPS fixe donnée par Tailscale à cette machine, ou adresse fournie : npm run installer -- https://mon-adresse */
async function trouverAdresse(): Promise<string> {
  const donnee = process.argv[2];
  if (donnee) return /^https:\/\/[a-z0-9.-]+$/.test(donnee) ? donnee : arreter('L’adresse doit ressembler à https://mon-serveur.exemple.cm, sans / à la fin.');
  const programme = ['tailscale', 'C:\\Program Files\\Tailscale\\tailscale.exe', '/Applications/Tailscale.app/Contents/MacOS/Tailscale']
    .find((p) => spawnSync(p, ['version'], { stdio: 'ignore' }).status === 0);
  if (!programme) return arreter('Tailscale n’est pas installé. Téléchargez-le sur https://tailscale.com/download, connectez-vous, puis relancez « npm run installer ».');
  let nom = nomPublic(programme);
  if (!nom) return arreter('Tailscale est installé mais pas connecté. Ouvrez-le, connectez-vous, puis relancez « npm run installer ».');
  // L'adresse est publique : elle ne doit pas porter le nom de l'ordinateur, souvent celui de son propriétaire.
  if (!existsSync(secrets) && !nom.startsWith('reveal')) {
    spawnSync(programme, ['set', '--hostname=reveal'], { stdio: 'inherit' });
    for (let essai = 0; essai < 20 && !nom.startsWith('reveal'); essai++) {
      await attendre(1000);
      nom = nomPublic(programme);
    }
    if (!nom.startsWith('reveal')) return arreter(`Cette machine n’a pas pu être nommée « reveal » dans Tailscale.\n${ADMINISTRATEUR}`);
  }
  console.log('Ouverture de l’adresse publique. Si Tailscale affiche un lien, ouvrez-le et acceptez.');
  if (spawnSync(programme, ['funnel', '--bg', `${PORT}`], { stdio: 'inherit' }).status !== 0) return arreter(`Tailscale n’a pas pu ouvrir l’adresse publique. Suivez le message affiché au-dessus.\n${ADMINISTRATEUR}`);
  return `https://${nom}`;
}

const adresse = await trouverAdresse();
if (existsSync(secrets)) {
  const { cleAnnuaire } = JSON.parse(readFileSync(secrets, 'utf8'));
  writeFileSync(config, `${JSON.stringify({ adresse, cleAnnuaire }, null, 2)}\n`);
  console.log(`\nReveal est déjà installé sur cette machine : rien n’a été effacé.\n\nadresse     : ${adresse}\ncleAnnuaire : ${cleAnnuaire}\n`);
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
