import { Injectable, computed, inject, signal } from '@angular/core';
import { NavController } from '@ionic/angular/nav-controller';
import { VERROU_MS } from './constantes';
import { Crypto } from './crypto';
import type { Cles, Contenu, PieceJointe } from './protocole';
import { type DossierChiffre, Serveur } from './serveur';
import { signaleDanger } from './textes';

export interface DossierRecu extends DossierChiffre { recus: number; nonLus: number; danger: boolean; dernier: number }
export interface DossierLu extends DossierRecu { k: Uint8Array; contenus: (Contenu | null)[] }

const COFFRE = 'reveal.coffre';
const MIME = { photo: 'image/jpeg', son: 'audio/webm', video: 'video/webm' };

/** Espace du référent. La clé privée n'est en mémoire que tant que l'espace est déverrouillé. */
@Injectable({ providedIn: 'root' })
export class Espace {
  private readonly crypto = inject(Crypto);
  private readonly serveur = inject(Serveur);
  private readonly nav = inject(NavController);

  /** Vrai si un coffre existe sur ce téléphone. */
  readonly active = signal(localStorage.getItem(COFFRE) !== null);
  readonly session = signal<{ id: string; cles: Cles } | null>(null);
  readonly dossiers = signal<DossierRecu[]>([]);
  readonly dossier = signal<DossierLu | null>(null);
  readonly texte = signal('');
  /** Affiché une seule fois, juste après l'activation. */
  readonly secours = signal('');
  readonly aTraiter = computed(() => this.dossiers().filter((d) => !d.clos));
  readonly clos = computed(() => this.dossiers().filter((d) => d.clos));

  private readonly brouillons = new Map<string, Uint8Array>();
  private minuterie?: ReturnType<typeof setTimeout>;
  private derniereActivite = 0;

  async activer(code: string, phrase: string): Promise<void> {
    const secours = await this.crypto.appel('nouveauSecours');
    const cles = await this.crypto.appel('clesDuSecours', secours);
    const id = await this.serveur.activer(code, cles.publicKey);
    await this.garder(secours, phrase);
    this.secours.set(secours);
    this.ouvrirSession(id, cles);
  }

  async restaurer(secours: string, phrase: string): Promise<void> {
    const cles = await this.crypto.appel('clesDuSecours', secours);
    const { id } = await this.serveur.referent(cles.publicKey);
    await this.garder(secours, phrase);
    this.ouvrirSession(id, cles);
  }

  /** Renvoie faux si la clé attend encore la vérification de l'administrateur. */
  async deverrouiller(phrase: string): Promise<boolean> {
    const cles = await this.crypto.appel('deverrouiller', localStorage.getItem(COFFRE)!, phrase);
    const { id, verifie } = await this.serveur.referent(cles.publicKey);
    this.ouvrirSession(id, cles);
    return verifie;
  }

  /** Oublie les clés et les textes. Un brouillon est d'abord mis de côté, chiffré. */
  readonly verrouiller = (): void => {
    this.rangerBrouillon();
    clearTimeout(this.minuterie);
    this.ecouter('removeEventListener');
    this.session.set(null);
    this.dossier.set(null);
    this.dossiers.set([]);
    this.texte.set('');
    this.secours.set('');
    this.nav.navigateRoot('/referent');
  };

  verifierCle(): Promise<boolean> { return this.serveur.cleVerifiee(this.session()!.id); }

  /** Danger d'abord, puis messages non lus, puis le plus récent. */
  async actualiser(): Promise<void> {
    const { id, cles } = this.session()!;
    const dossiers = await Promise.all((await this.serveur.dossiers(id)).map(async (d): Promise<DossierRecu> => {
      const recus = d.messages.filter((m) => m.sens === 'E');
      const nouveaux = recus.slice(d.lus);
      const { contenus } = await this.crypto.appel('lireDossier', d.id, d.enveloppe, nouveaux, cles);
      return {
        ...d, recus: recus.length, nonLus: nouveaux.length, dernier: d.messages.at(-1)!.le,
        danger: contenus.some((c) => c !== null && signaleDanger(c.texte)),
      };
    }));
    this.dossiers.set(dossiers.sort((a, b) =>
      Number(b.danger) - Number(a.danger) || Number(b.nonLus > 0) - Number(a.nonLus > 0) || b.dernier - a.dernier));
  }

  async ouvrir(d: DossierRecu): Promise<void> {
    await this.rangerBrouillon();
    const { cles } = this.session()!;
    const lu = await this.crypto.appel('lireDossier', d.id, d.enveloppe, d.messages, cles);
    const brouillon = this.brouillons.get(d.id);
    this.texte.set(brouillon ? await this.crypto.appel('desceller', brouillon, cles) : '');
    this.brouillons.delete(d.id);
    this.dossier.set({ ...d, ...lu });
    if (d.nonLus) await this.serveur.marquerLus(d.id, d.recus);
  }

  async repondre(): Promise<void> {
    const d = this.dossier()!;
    const contenu = { texte: this.texte().trim(), pieces: [] };
    const n = d.messages.length - d.recus + 1;
    const corps = await this.crypto.appel('ecrireReferent', d.id, d.k, n, contenu);
    await this.serveur.envoyer(d.id, { n, sens: 'R', corps }, []);
    this.texte.set('');
    this.dossier.set({ ...d, messages: [...d.messages, { n, sens: 'R', corps, le: Date.now() }], contenus: [...d.contenus, contenu] });
  }

  clore(): Promise<void> { return this.serveur.clore(this.dossier()!.id); }

  /** Adresse en mémoire du fichier déchiffré. L'écran qui l'affiche la libère en se fermant. */
  async fichier({ id, type, cle }: PieceJointe): Promise<string> {
    const clair = await this.crypto.appel('dechiffrerFichier', await this.serveur.fichier(id), cle);
    return URL.createObjectURL(new Blob([clair as Uint8Array<ArrayBuffer>], { type: MIME[type] }));
  }

  /** Ferme la réponse commencée avec la clé publique du référent : lui seul pourra la rouvrir. */
  private async rangerBrouillon(): Promise<void> {
    const d = this.dossier();
    if (d && this.texte()) this.brouillons.set(d.id, await this.crypto.appel('sceller', this.texte(), this.session()!.cles.publicKey));
  }

  private async garder(secours: string, phrase: string): Promise<void> {
    localStorage.setItem(COFFRE, await this.crypto.appel('verrouiller', secours, phrase));
    this.active.set(true);
  }

  private ouvrirSession(id: string, cles: Cles): void {
    this.session.set({ id, cles });
    this.ecouter('addEventListener');
    this.noterActivite();
  }
  private ecouter(action: 'addEventListener' | 'removeEventListener'): void {
    document[action]('pointerdown', this.noterActivite);
    document[action]('input', this.noterActivite);
    document[action]('visibilitychange', this.auRetour);
  }
  private readonly noterActivite = (): void => {
    this.derniereActivite = Date.now();
    clearTimeout(this.minuterie);
    this.minuterie = setTimeout(this.verrouiller, VERROU_MS);
  };
  /** Android suspend les minuteries en veille : on compare l'heure réelle au retour. */
  private readonly auRetour = (): void => {
    if (!document.hidden && Date.now() - this.derniereActivite >= VERROU_MS) this.verrouiller();
  };
}
