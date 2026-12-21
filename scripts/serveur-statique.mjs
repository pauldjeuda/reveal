// Petit serveur statique avec repli sur index.html, pour les tests de bout en bout et la démonstration.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const racine = process.argv[2] ?? 'dist/reveal/browser';
const port = Number(process.argv[3] ?? 4200);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };

createServer(async (req, res) => {
  const chemin = normalize(decodeURIComponent((req.url ?? '/').split('?')[0])).replace(/^(\.\.[/\\])+/, '');
  for (const candidat of [join(racine, chemin), join(racine, 'index.html')]) {
    try {
      const donnees = await readFile(candidat);
      res.writeHead(200, { 'Content-Type': types[extname(candidat)] ?? 'application/octet-stream' });
      res.end(donnees);
      return;
    } catch { /* on essaie le repli */ }
  }
  res.writeHead(404).end();
}).listen(port, () => console.log(`http://localhost:${port}`));
