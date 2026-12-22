import { Injectable, computed, inject, signal } from '@angular/core';
import { Annuaire, type ListeSignee, type Referent, estOuvert } from './annuaire';
import { deBase64, identifiant, tirerCode } from './constantes';
import { Crypto } from './crypto';
import type { PieceJointe, Sens, TypePiece } from './protocole';
import { type Depot, type DossierEtudiant, Echec, type Fichier, Serveur } from './serveur';

/** Un campus, avec les informations de son établissement. */
export interface Lieu { id: string; nom: string; sigle: string; ecoute: string; campus: string; ville: string; referents: Referent[] }
/** Fichier prêt à partir, encore en clair, en mémoire seulement. */
export interface Piece { type: TypePiece; blob: Blob; duree: number }
/** `texte` absent : ancien message de l'étudiant, jamais réaffiché. `null` : message modifié en route. */
export interface Bulle { sens: Sens; le: number; texte?: string | null }
interface Ouvert { id: string; referent: string; jeton: string; k: Uint8Array; cle?: string; lus: number; clos: number | null; bulles: Bulle[] }
interface Pret { depot: Depot; message: { id: string; n: number; corps: Uint8Array }; fichiers: Fichier[] }

/** Tout ce que l'étudiant fait vit ici, en mémoire. Fermer l'application l'efface. */
@Injectable({ providedIn: 'root' })
export class Etudiant {
  private readonly crypto = inject(Crypto);
  private readonly serveur = inject(Serveur);
  private readonly annuaire = inject(Annuaire);

  private readonly liste = signal<ListeSignee | null>(null);
  readonly echecListe = signal<unknown>(null);
  readonly lieux = computed<Lieu[]>(() => (this.liste()?.etablissements ?? []).flatMap(({ nom, sigle, ecoute, campus }) =>
    campus.filter(estOuvert).map((c) => ({ id: c.id, nom, sigle, ecoute, campus: c.nom, ville: c.ville, referents: c.referents }))));
  readonly charge = computed(() => this.liste() !== null);

  readonly lieu = signal<Lieu | null>(null);
  readonly referent = signal<Referent | null>(null);
  readonly texte = signal('');
  readonly pieces = signal<Piece[]>([]);
  readonly code = signal('');
  /** Avancement de l'envoi des fichiers, de 0 à 100. */
  readonly progres = signal<number | null>(null);

  readonly dossier = signal<Ouvert | null>(null);
  readonly etat = computed(() => {
    const d = this.dossier();
    if (!d) return '';
    if (d.clos) return 'Clos';
    if (d.bulles.at(-1)!.sens === 'R') return 'Réponse reçue';
    return d.bulles.filter((b) => b.sens === 'E').length <= d.lus ? 'Lu' : 'Envoyé';
  });

  private pret: Pret | null = null;
  private reponse: { texte: string; pieces: Piece[]; id: string; jointes: PieceJointe[]; fichiers: Fichier[] } | null = null;
  private readonly recus = new Set<string>();
  /** Messages écrits pendant cette visite, par numéro : les seuls que l'étudiant revoit. */
  private readonly ecrits = new Map<number, string>();

  async charger(): Promise<void> {
    this.echecListe.set(null);
    try {
      this.liste.set(await this.annuaire.charger());
    } catch (e) {
      this.echecListe.set(e);
    }
  }

  nouveauCode(): void {
    this.code.set(tirerCode(6));
    this.pret = null;
  }

  /** Chiffre sur le téléphone, envoie, puis oublie tout. Réessayer renvoie exactement le même dossier. */
  async envoyer(): Promise<void> {
    this.pret ??= await this.preparer();
    const { depot, message, fichiers } = this.pret;
    await this.televerser(fichiers);
    await this.serveur.deposer(depot, message, fichiers.map((f) => f.id));
    this.effacer();
  }

  async ouvrir(code: string): Promise<void> {
    if (!this.charge()) await this.charger();
    const { casier, jeton } = await this.crypto.appel('cleDuCode', code);
    const d = await this.serveur.ouvrir(jeton);
    await this.afficher(d, jeton, await this.crypto.appel('ouvrirCasier', d.casier, casier));
  }

  async relire(): Promise<void> {
    const { jeton, k } = this.dossier()!;
    await this.afficher(await this.serveur.ouvrir(jeton), jeton, k);
  }

  async repondre(texte: string, pieces: Piece[]): Promise<void> {
    if (this.reponse?.texte !== texte || this.reponse.pieces !== pieces) {
      this.reponse = { texte, pieces, id: identifiant(), ...(await this.chiffrerPieces(pieces)) };
    }
    const { id, jointes, fichiers } = this.reponse;
    await this.televerser(fichiers);
    for (let essai = 0; ; essai++) {
      const d = this.dossier()!;
      const n = d.bulles.filter((b) => b.sens === 'E').length + 1;
      const corps = await this.crypto.appel('ecrireEtudiant', d.id, d.k, n, { texte, pieces: jointes }, deBase64(d.cle!));
      try {
        await this.serveur.repondre(d.jeton, { id, n, corps }, fichiers.map((f) => f.id));
        this.ecrits.set(n, texte);
        break;
      } catch (e) {
        if (!(e instanceof Echec) || e.code !== 'CONFLIT' || essai) throw e;
        await this.relire();
      }
    }
    this.reponse = null;
    await this.relire().catch(() => {});
  }

  effacer(): void {
    this.lieu.set(null);
    this.referent.set(null);
    this.texte.set('');
    this.pieces.set([]);
    this.code.set('');
    this.dossier.set(null);
    this.pret = this.reponse = null;
    this.recus.clear();
    this.ecrits.clear();
  }

  private async preparer(): Promise<Pret> {
    const { id: referent, cle } = this.referent()!;
    const cleReferent = deBase64(cle!);
    const id = identifiant();
    const { jointes, fichiers } = await this.chiffrerPieces(this.pieces());
    const { k, ...boites } = await this.crypto.appel('nouveauDossier', this.code(), cleReferent);
    const corps = await this.crypto.appel('ecrireEtudiant', id, k, 1, { texte: this.texte().trim(), pieces: jointes }, cleReferent);
    return { depot: { id, referent, ...boites }, message: { id: identifiant(), n: 1, corps }, fichiers };
  }

  private async televerser(fichiers: Fichier[]): Promise<void> {
    const restants = fichiers.filter((f) => !this.recus.has(f.id));
    const total = restants.reduce((n, f) => n + f.corps.length, 0);
    let fait = 0;
    try {
      for (const f of restants) {
        await this.serveur.televerser(f, (octets) => this.progres.set(Math.floor(((fait + octets) / total) * 100)));
        this.recus.add(f.id);
        fait += f.corps.length;
      }
    } finally {
      this.progres.set(null);
    }
  }

  private async afficher(d: DossierEtudiant, jeton: string, k: Uint8Array): Promise<void> {
    const reponses = (await this.crypto.appel('lire', d.id, k, d.messages.filter((m) => m.sens === 'R'))).values();
    this.dossier.set({
      id: d.id, referent: d.referent, jeton, k, lus: d.lus, clos: d.clos, cle: this.cleDuReferent(d.referent),
      bulles: d.messages.map(({ sens, le, n }) => (sens === 'E' ? { sens, le, texte: this.ecrits.get(n) } : { sens, le, texte: reponses.next().value?.texte ?? null })),
    });
  }

  /** Absente si le référent n'est plus dans l'annuaire : on peut lire, mais plus écrire. */
  private cleDuReferent(id: string): string | undefined {
    for (const e of this.liste()?.etablissements ?? []) for (const c of e.campus) for (const r of c.referents) if (r.id === id) return r.cle ?? undefined;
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
