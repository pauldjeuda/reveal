import { registerPlugin } from '@capacitor/core';

/**
 * Ouvre la fiche de l'application dans les réglages Android (pour réactiver l'appareil photo ou le micro).
 * Le plugin natif est dans android/ (ReglagesSystemePlugin). Sur le web, il n'y a rien à ouvrir.
 */
interface ReglagesSystemePlugin { ouvrir(): Promise<void> }
export const ReglagesSysteme = registerPlugin<ReglagesSystemePlugin>('ReglagesSysteme', {
  web: { ouvrir: async () => undefined } as ReglagesSystemePlugin,
});
