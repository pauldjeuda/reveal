/// <reference lib="webworker" />
import s from 'libsodium-wrappers-sumo';
import * as protocole from './protocole';

/** Le chiffrement tourne à part : l'écran ne se fige jamais, même pour une vidéo. */
addEventListener('message', async ({ data: { id, nom, args } }) => {
  await s.ready;
  try {
    postMessage({ id, resultat: (protocole as Record<string, any>)[nom](...args) });
  } catch {
    postMessage({ id, echec: true });
  }
});
