/** Serveur du banc d'essai Android : `node tests/serveur_essai.ts config.json` écrit la configuration, puis sert sur le port 3000. */
import { writeFileSync } from 'node:fs';
import { clePublique, nouveauSecours } from '../serveur/cles.ts';
import { demarrer } from './banc.ts';

const [, , action, secoursOuFichier] = process.argv;
if (action === 'preparer') {
  const secours = nouveauSecours();
  writeFileSync('essai.json', JSON.stringify({ adresse: 'http://localhost:3000', cleAnnuaire: clePublique(secours, 'annuaire'), secours }));
} else {
  await demarrer(3000, secoursOuFichier, ['https://localhost']);
  console.log('prêt');
}
