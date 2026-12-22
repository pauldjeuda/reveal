import { Injectable, computed, inject, signal } from '@angular/core';
import { identifiant } from './constantes';
import { Crypto } from './crypto';
import type { Contenu, Paire, PieceJointe } from './protocole';
import { type DossierChiffre, Echec, Serveur } from './serveur';
import { Session } from './session';
import { signaleDanger, signaleSecurite } from './textes';

export interface DossierRecu extends DossierChiffre { recus: number; nonLus: number; danger: boolean; dernier: number }
export interface DossierLu extends DossierRecu { k: Uint8Array; contenus: (Contenu | null)[] }

const MIME = { photo: 'image/jpeg', son: 'audio/webm', video: 'video/webm' };

/** Dossiers d'un référent. */
@Injectable({ providedIn: 'root' })
export class Espace {
  private readonly crypto = inject(Crypto);
  private readonly serveur = inject(Serveur);
  private readonly session = inject(Session);

  readonly dossiers = signal<DossierRecu[]>([]);
  readonly dossier = signal<DossierLu | null>(null);
  readonly texte = signal('');
  readonly aTraiter = computed(() => this.dossiers().filter((d) => !d.clos));
  readonly clos = computed(() => this.dossiers().filter((d) => d.clos));

  private revision = '';
  private readonly brouillons = new Map<string, Uint8Array>();
  /** Réponse en cours d'envoi : réessayer garde le même identifiant, donc jamais de doublon. */
  private enCours = { texte: '', id: '' };

  constructor() {
    this.session.avantDeFermer(() => {
      this.rangerBrouillon();
      this.dossier.set(null);
      this.dossiers.set([]);
      this.texte.set('');
      this.revision = '';
    });
  }
  private get boite(): Paire { return this.session.ouverte()!.cles.boite; }

  /** Danger d'abord, puis messages non lus, puis le plus récent. */
  async actualiser(): Promise<void> {
    const { revision, dossiers } = await this.serveur.dossiers(this.revision);
    if (!dossiers) return;
    const lus = await Promise.all(dossiers.map(async (d) => this.resumer(d, (await this.crypto.appel('lireDossier', d.id, d.enveloppe, d.messages.filter((m) => m.corps), this.boite)).contenus)));
    this.revision = revision;
    this.dossiers.set(lus.sort((a, b) =>
      Number(b.danger) - Number(a.danger) || Number(b.nonLus > 0) - Number(a.nonLus > 0) || b.dernier - a.dernier));
  }

  async ouvrir(id: string): Promise<void> {
    await this.rangerBrouillon();
    await this.relire(id);
    const brouillon = this.brouillons.get(id);
    this.texte.set(brouillon ? await this.crypto.appel('desceller', brouillon, this.boite) : '');
    this.brouillons.delete(id);
  }

  /** Recharge le dossier affiché et note que ses messages sont lus. */
  async relire(id: string): Promise<void> {
    const d = await this.serveur.dossier(id);
    const { k, contenus } = await this.crypto.appel('lireDossier', d.id, d.enveloppe, d.messages, this.boite);
    const resume = this.resumer(d, contenus);
    this.dossier.set({ ...resume, k, contenus });
    if (resume.nonLus) await this.serveur.marquerLus(id, resume.recus);
  }

  async repondre(): Promise<void> {
    const texte = this.texte().trim();
    if (this.enCours.texte !== texte) this.enCours = { texte, id: identifiant() };
    for (let essai = 0; ; essai++) {
      const d = this.dossier()!;
      const n = d.messages.length - d.recus + 1;
      const corps = await this.crypto.appel('ecrireReferent', d.id, d.k, n, { texte, pieces: [] });
      try {
        await this.serveur.repondreReferent(d.id, { id: this.enCours.id, n, corps });
        break;
      } catch (e) {
        if (!(e instanceof Echec) || e.code !== 'CONFLIT' || essai) throw e;
        await this.relire(d.id);
      }
    }
    this.enCours = { texte: '', id: '' };
    this.texte.set('');
    await this.relire(this.dossier()!.id).catch(() => {});
  }

  changerEtat(clos: boolean): Promise<void> { return this.serveur.changerEtat(this.dossier()!.id, clos); }

  /** Adresse en mémoire du fichier ouvert. L'écran qui l'affiche la libère en se fermant. */
  async fichier({ id, type, cle }: PieceJointe): Promise<string> {
    const clair = await this.crypto.appel('dechiffrerFichier', await this.serveur.fichier(id), cle);
    return URL.createObjectURL(new Blob([clair as Uint8Array<ArrayBuffer>], { type: MIME[type] }));
  }

  /** Le dernier message qui parle de sécurité décide : « en danger » s'efface quand la personne écrit qu'elle est en sécurité. */
  private resumer(d: DossierChiffre, contenus: (Contenu | null)[]): DossierRecu {
    const recus = d.messages.filter((m) => m.sens === 'E').length;
    const dernier = contenus.findLast((c) => c && (signaleDanger(c.texte) || signaleSecurite(c.texte)));
    return { ...d, recus, nonLus: recus - d.lus, dernier: d.messages.at(-1)!.le, danger: !d.clos && !!dernier && signaleDanger(dernier.texte) };
  }

  /** Ferme la réponse commencée avec la clé publique du référent : lui seul pourra la rouvrir. */
  private async rangerBrouillon(): Promise<void> {
    const d = this.dossier();
    if (d && this.texte()) this.brouillons.set(d.id, await this.crypto.appel('sceller', this.texte(), this.boite.publicKey));
  }
}
