import { Injectable, inject, signal } from '@angular/core';
import { NavController } from '@ionic/angular/nav-controller';
import { Annuaire } from './annuaire';
import { VERROU_MS, enBase64 } from './constantes';
import { Crypto } from './crypto';
import type { Cles } from './protocole';
import { Echec, Serveur } from './serveur';

export type Role = 'referent' | 'admin';
/** Un espace gardé sur ce téléphone. `coffre` est illisible sans la phrase secrète. `aNoter` : le code de secours n'a pas encore été recopié. */
export interface Coffre { id: string; role: Role; nom: string; coffre: string; aNoter?: boolean }
export interface Ouverte { id: string; role: Role; cles: Cles }

const COFFRES = 'reveal.coffres';

/** Espaces protégés par une phrase secrète. Les clés ne sont en mémoire que tant que l'espace est ouvert. */
@Injectable({ providedIn: 'root' })
export class Session {
  private readonly crypto = inject(Crypto);
  private readonly serveur = inject(Serveur);
  private readonly annuaire = inject(Annuaire);
  private readonly nav = inject(NavController);

  readonly coffres = signal<Coffre[]>(JSON.parse(localStorage.getItem(COFFRES) ?? '[]'));
  readonly ouverte = signal<Ouverte | null>(null);
  /** Affiché une seule fois, juste après l'activation. */
  readonly secours = signal('');

  private readonly avantFermeture: (() => void)[] = [];
  private minuterie?: ReturnType<typeof setTimeout>;
  private derniereActivite = 0;

  /** Active l'espace d'un référent. Son téléphone crée les clés ; seules les clés publiques partent. */
  async activer(code: string, phrase: string): Promise<void> {
    const secours = await this.crypto.appel('nouveauSecours');
    const cles = await this.crypto.appel('clesDuSecours', secours);
    const { id } = await this.serveur.activer(code, cles.boite.publicKey, cles.connexion.publicKey);
    await this.garder({ id, role: 'referent', nom: 'Référent', aNoter: true }, secours, phrase);
    this.secours.set(secours);
    this.commencer({ id, role: 'referent', cles });
    this.serveur.connecter(cles.connexion).catch(() => {});
  }

  /** Rouvre un espace sur ce téléphone à partir du code de secours. */
  async retrouver(secours: string, phrase: string): Promise<string> {
    const cles = await this.crypto.appel('clesDuSecours', secours);
    const { id, role } = await this.serveur.connecter(cles.connexion);
    await this.garder({ id, role, nom: role === 'admin' ? 'Administrateur' : 'Référent' }, secours, phrase);
    this.commencer({ id, role, cles });
    return this.suite();
  }

  /** Renvoie l'écran à afficher. */
  async ouvrir({ coffre, aNoter }: Coffre, phrase: string): Promise<string> {
    const secours = await this.crypto.appel('ouvrirCoffre', coffre, phrase);
    const cles = await this.crypto.appel('clesDuSecours', secours);
    this.commencer({ ...(await this.serveur.connecter(cles.connexion)), cles });
    if (!aNoter) return this.suite();
    this.secours.set(secours);
    return '/espace/secours';
  }

  /** Le code de secours est recopié : il ne sera plus jamais affiché. */
  secoursNote(): void {
    this.secours.set('');
    const { id } = this.ouverte()!;
    this.enregistrer(this.coffres().map(({ aNoter, ...c }) => (c.id === id || !aNoter ? c : { ...c, aNoter })));
  }

  /** Vrai quand la liste signée contient la clé de ce référent. Une autre clé à sa place est une alerte. Reprend aussi son nom. */
  async confirme(): Promise<boolean> {
    const { id, cles } = this.ouverte()!;
    const liste = await this.annuaire.charger().catch((e) => { if (e instanceof Echec && e.code === 'AUCUN_ANNUAIRE') return null; throw e; });
    for (const e of liste?.etablissements ?? []) for (const c of e.campus) for (const r of c.referents) {
      if (r.id !== id) continue;
      const nom = `${r.nom}, ${c.nom}`;
      if (this.coffres().some((x) => x.id === id && x.nom !== nom)) this.enregistrer(this.coffres().map((x) => (x.id === id ? { ...x, nom } : x)));
      if (r.cle && r.cle !== enBase64(cles.boite.publicKey)) throw new Echec('CLE_DIFFERENTE');
      return !!r.cle;
    }
    return false;
  }

  avantDeFermer(f: () => void): void { this.avantFermeture.push(f); }

  /** Oublie les clés et les textes. */
  readonly fermer = (): void => {
    if (!this.ouverte()) return;
    this.avantFermeture.forEach((f) => f());
    clearTimeout(this.minuterie);
    this.ecouter('removeEventListener');
    this.serveur.deconnecter();
    this.ouverte.set(null);
    this.secours.set('');
    this.nav.navigateRoot('/espace');
  };

  oublier(id: string): void { this.enregistrer(this.coffres().filter((c) => c.id !== id)); }

  private async suite(): Promise<string> {
    if (this.ouverte()!.role === 'admin') return '/admin';
    return (await this.confirme()) ? '/referent/dossiers' : '/espace/confirmation';
  }
  private async garder(c: Omit<Coffre, 'coffre'>, secours: string, phrase: string): Promise<void> {
    const coffre = await this.crypto.appel('verrouiller', secours, phrase);
    this.enregistrer([...this.coffres().filter((x) => x.id !== c.id), { ...c, coffre }]);
  }
  private enregistrer(coffres: Coffre[]): void {
    localStorage.setItem(COFFRES, JSON.stringify(coffres));
    this.coffres.set(coffres);
  }

  private commencer(s: Ouverte): void {
    this.ouverte.set(s);
    this.ecouter('addEventListener');
    this.noterActivite();
  }
  private ecouter(action: 'addEventListener' | 'removeEventListener'): void {
    document[action]('pointerdown', this.noterActivite);
    document[action]('input', this.noterActivite);
    document[action]('visibilitychange', this.auRetour);
  }
  readonly noterActivite = (): void => {
    this.derniereActivite = Date.now();
    clearTimeout(this.minuterie);
    this.minuterie = setTimeout(this.fermer, VERROU_MS);
  };
  /** Android suspend les minuteries en veille : on compare l'heure réelle au retour. */
  private readonly auRetour = (): void => {
    if (!document.hidden && Date.now() - this.derniereActivite >= VERROU_MS) this.fermer();
  };
}
