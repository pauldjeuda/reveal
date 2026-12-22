import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { clePublique, nouveauSecours } from '../serveur/cles.ts';
import { demarrer } from './banc.ts';

/** Démarre un serveur neuf et relie l'application fabriquée à ce serveur. */
export default async function preparer() {
  const secours = nouveauSecours();
  const config = join(tmpdir(), 'reveal-essai.json');
  writeFileSync(config, JSON.stringify({ adresse: 'http://localhost:3100', cleAnnuaire: clePublique(secours, 'annuaire') }));
  execFileSync(process.execPath, ['outils/configurer.ts', config], { env: { ...process.env, REVEAL_ESSAI: '1' }, stdio: 'inherit' });
  const banc = await demarrer(3100, secours, ['http://localhost:4300']);
  process.env['SECOURS_ADMIN'] = secours;
  process.env['DONNEES'] = banc.donnees;
  return banc.fermer;
}
