import { Injectable, signal } from '@angular/core';
import { Preferences } from '@capacitor/preferences';
import { Etablissement } from '../modeles/etablissement';

const CLE_ACCUEIL = 'accueil_vu';
const CLE_ETAB = 'etablissement';

/**
 * Les seuls réglages gardés sur le téléphone : « accueil vu » et l'établissement scanné (le thème suit le système).
 * Jamais de récit, de code ni de message ici.
 */
@Injectable({ providedIn: 'root' })
export class ReglagesPersistants {
  readonly accueilVu = signal(false);
  readonly etablissement = signal<Etablissement | null>(null);

  async charger(): Promise<void> {
    try {
      this.accueilVu.set((await Preferences.get({ key: CLE_ACCUEIL })).value === '1');
      const e = (await Preferences.get({ key: CLE_ETAB })).value;
      if (e) this.etablissement.set(JSON.parse(e) as Etablissement);
    } catch {
      /* Pas de stockage disponible : on repart de zéro. */
    }
  }

  async marquerAccueilVu(): Promise<void> {
    this.accueilVu.set(true);
    await Preferences.set({ key: CLE_ACCUEIL, value: '1' });
  }

  async memoriserEtablissement(e: Etablissement): Promise<void> {
    this.etablissement.set(e);
    await Preferences.set({ key: CLE_ETAB, value: JSON.stringify(e) });
  }

  /** Efface tout, y compris le stockage du navigateur. */
  async toutEffacer(): Promise<void> {
    this.accueilVu.set(false);
    this.etablissement.set(null);
    try { await Preferences.clear(); } catch { /* rien à effacer */ }
    try { localStorage.clear(); sessionStorage.clear(); } catch { /* rien à effacer */ }
    try {
      for (const c of await caches.keys()) await caches.delete(c);
      const bases = await (indexedDB as IDBFactory & { databases?: () => Promise<{ name?: string }[]> }).databases?.();
      bases?.forEach((b) => b.name && indexedDB.deleteDatabase(b.name));
    } catch { /* rien à effacer */ }
  }
}
