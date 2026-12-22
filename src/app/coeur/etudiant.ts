import { Injectable, computed, inject, signal } from '@angular/core';
import { CLE_ANNUAIRE, VERSION_ANNUAIRE_MIN } from './annuaire';
import { deBase64, identifiant, tirerCode } from './constantes';
import { Crypto } from './crypto';
import type { Contenu, PieceJointe, Sens, TypePiece } from './protocole';
import { type Annuaire, type CodeEchec, type DossierChiffre, Echec, type Ecole, type Fichier, type Referent, Serveur } from './serveur';

/** Fichier prêt à partir, encore en clair, en mémoire seulement. */
export interface Piece { type: TypePiece; blob: Blob; duree: number }
/** `texte` absent : ancien message de l'étudiant, jamais réaffiché. `null` : message modifié en route. */
export interface Bulle { sens: Sens; le: number; texte?: string | null }
export interface DossierOuvert { id: string; k: Uint8Array; cle?: string; lus: number; clos: number | null; bulles: Bulle[] }

/** Tout ce que l'étudiant fait vit ici, en mémoire. Fermer l'application l'efface. */
@Injectable({ providedIn: 'root' })
export class Etudiant {
  private readonly crypto = inject(Crypto);
  private readonly serveur = inject(Serveur);

  readonly ecoles = signal<Ecole[] | null>(null);
  readonly echecAnnuaire = signal<CodeEchec | null>(null);

  readonly ecole = signal<Ecole | null>(null);
  readonly referent = signal<Referent | null>(null);
  readonly texte = signal('');
  readonly pieces = signal<Piece[]>([]);
  readonly code = signal('');
  private id = '';

  readonly dossier = signal<DossierOuvert | null>(null);
  readonly etat = computed(() => {
    const d = this.dossier();
    if (!d) return '';
    if (d.clos) return 'Clos';
    if (d.bulles.at(-1)!.sens === 'R') return 'Réponse reçue';
    return d.bulles.filter((b) => b.sens === 'E').length <= d.lus ? 'Lu' : 'Envoyé';
  });

  /** Télécharge l'annuaire, puis contrôle signature, version et date avant de s'en servir. */
  async charger(): Promise<void> {
    this.echecAnnuaire.set(null);
    try {
      const { octets, signature } = await this.serveur.annuaire();
      if (!(await this.crypto.appel('signatureValide', octets, signature, CLE_ANNUAIRE))) throw new Echec('ANNUAIRE_REFUSE');
      const a: Annuaire = JSON.parse(new TextDecoder().decode(octets));
      if (a.version < VERSION_ANNUAIRE_MIN || a.expire < Date.now()) throw new Echec('ANNUAIRE_REFUSE');
      this.ecoles.set(a.ecoles);
    } catch (e) {
      this.echecAnnuaire.set(e instanceof Echec ? e.code : 'ANNUAIRE_REFUSE');
    }
  }

  nouveauCode(): void {
    this.id ||= identifiant();
    this.code.set(tirerCode(6));
  }

  /** Chiffre sur le téléphone, envoie, puis oublie tout. */
  async envoyer(): Promise<void> {
    const { id: referent, cle } = this.referent()!;
    const cleReferent = deBase64(cle);
    const { jointes, fichiers } = await this.chiffrerPieces(this.pieces());
    const { k, ...boites } = await this.crypto.appel('nouveauDossier', this.code(), cleReferent);
    const corps = await this.crypto.appel('ecrireEtudiant', this.id, k, 1, { texte: this.texte().trim(), pieces: jointes }, cleReferent);
    await this.serveur.deposer({ id: this.id, referent, ...boites, message: { n: 1, sens: 'E', corps } }, fichiers);
    this.effacer();
  }

  async ouvrir(code: string): Promise<void> {
    if (!this.ecoles()) await this.charger();
    const { casier, jeton } = await this.crypto.appel('cleDuCode', code);
    const d = await this.serveur.ouvrir(jeton);
    const k = await this.crypto.appel('ouvrirCasier', d.casier, casier);
    const reponses = (await this.crypto.appel('lire', d.id, k, d.messages.filter((m) => m.sens === 'R'))).values();
    this.dossier.set({
      id: d.id, k, lus: d.lus, clos: d.clos, cle: this.cleDuReferent(d),
      bulles: d.messages.map(({ sens, le }) => (sens === 'E' ? { sens, le } : { sens, le, texte: this.texteDe(reponses.next().value) })),
    });
  }

  async repondre(texte: string, pieces: Piece[]): Promise<void> {
    const d = this.dossier()!;
    const n = d.bulles.filter((b) => b.sens === 'E').length + 1;
    const { jointes, fichiers } = await this.chiffrerPieces(pieces);
    const corps = await this.crypto.appel('ecrireEtudiant', d.id, d.k, n, { texte, pieces: jointes }, deBase64(d.cle!));
    await this.serveur.envoyer(d.id, { n, sens: 'E', corps }, fichiers);
    this.dossier.set({ ...d, clos: null, bulles: [...d.bulles, { sens: 'E', le: Date.now(), texte }] });
  }

  effacer(): void {
    this.ecole.set(null);
    this.referent.set(null);
    this.texte.set('');
    this.pieces.set([]);
    this.code.set('');
    this.dossier.set(null);
    this.id = '';
  }

  private texteDe(c: Contenu | null | undefined): string | null { return c?.texte ?? null; }

  /** Absente si le référent n'est plus dans l'annuaire : on peut lire, mais plus écrire. */
  private cleDuReferent(d: DossierChiffre): string | undefined {
    for (const e of this.ecoles() ?? []) for (const r of e.referents) if (r.id === d.referent) return r.cle;
    return undefined;
  }

  private async chiffrerPieces(pieces: Piece[]): Promise<{ jointes: PieceJointe[]; fichiers: Fichier[] }> {
    const jointes: PieceJointe[] = [];
    const fichiers: Fichier[] = [];
    for (const { type, blob, duree } of pieces) {
      const { corps, cle } = await this.crypto.appel('chiffrerFichier', new Uint8Array(await blob.arrayBuffer()));
      const id = identifiant();
      jointes.push({ id, type, duree, taille: blob.size, cle });
      fichiers.push({ id, corps });
    }
    return { jointes, fichiers };
  }
}
