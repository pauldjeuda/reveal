/** Lance le serveur : `npm run serveur`. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Reveal } from './serveur.ts';

const donnees = process.env['REVEAL_DONNEES'] ?? join(import.meta.dirname, 'donnees');
const port = Number(process.env['REVEAL_PORT'] ?? 3000);
const secrets = join(donnees, 'secrets.json');
if (!existsSync(secrets)) {
  console.error('Reveal n’est pas encore installé sur cette machine. Lancez d’abord : npm run installer');
  process.exit(1);
}
const s = JSON.parse(readFileSync(secrets, 'utf8'));
const reveal = new Reveal({
  donnees,
  poivre: Buffer.from(s.poivre, 'base64url'),
  cleCasier: Buffer.from(s.cleCasier, 'base64url'),
  adminConnexion: s.adminConnexion,
  cleAnnuaire: s.cleAnnuaire,
  origines: ['https://localhost', ...(process.env['REVEAL_ORIGINES']?.split(',') ?? [])],
});
reveal.http.on('error', (e: NodeJS.ErrnoException) => {
  console.error(e.code === 'EADDRINUSE' ? `Le port ${port} est déjà pris : Reveal tourne sans doute déjà.` : e);
  process.exit(1);
});
reveal.http.listen(port, '127.0.0.1', () => console.log(`Reveal fonctionne sur cette machine, port ${port}. Laissez cette fenêtre ouverte. Ctrl+C pour arrêter.`));
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => reveal.arreter().then(() => process.exit(0)));
