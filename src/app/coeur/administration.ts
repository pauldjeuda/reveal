import { Injectable, inject, signal } from '@angular/core';
import { Annuaire, type Campus, type Etablissement, type ListeSignee, type Referent } from './annuaire';
import { identifiant, tirerCode } from './constantes';
import { Crypto } from './crypto';
import { Echec, Serveur, type Suivi } from './serveur';
import { Session } from './session';

const JOUR = 86_400_000;
const VALIDITE = 30 * JOUR;

export const nouveauReferent = (role: Referent['role'], nom = '', fonction = ''): Referent => ({ id: identifiant(), role, nom, fonction, cle: null });
export const nouveauCampus = (nom: string, ville: string, titulaire = '', suppleant = ''): Campus =>
  ({ id: identifiant(), nom, ville, referents: [nouveauReferent('titulaire', titulaire), nouveauReferent('suppléant', suppleant)] });
/** Première liste, signée à la première ouverture de l'espace administrateur. */
const premiereListe = (): Etablissement[] => [{
  id: identifiant(), nom: 'Institut Universitaire Saint Jean', sigle: 'IUSJ', ecoute: '',
  campus: [nouveauCampus('Campus d’Eyang', 'Eyang', 'Edwige', 'Vitale'), nouveauCampus('Campus d’Etokkoss', 'Yaoundé', 'Carole', 'Hermann')],
}];

/** L'administrateur modifie la liste sur son téléphone et la signe. Le serveur ne peut ni la changer ni la signer. */
@Injectable({ providedIn: 'root' })
export class Administration {
  private readonly crypto = inject(Crypto);
  private readonly serveur = inject(Serveur);
  private readonly annuaire = inject(Annuaire);
  private readonly session = inject(Session);

  readonly liste = signal<ListeSignee | null>(null);
  readonly suivi = signal<ReadonlyMap<string, Suivi>>(new Map());

  constructor() { this.session.avantDeFermer(() => { this.liste.set(null); this.suivi.set(new Map()); }); }

  /** La liste est signée de nouveau quand il lui reste moins de 23 jours : ouvrir l'espace une fois par mois suffit. */
  async charger(): Promise<void> {
    try {
      this.liste.set(await this.annuaire.charger(true));
      if (this.liste()!.expire < Date.now() + VALIDITE - 7 * JOUR) await this.modifier(() => {});
    } catch (e) {
      if (!(e instanceof Echec) || e.code !== 'AUCUN_ANNUAIRE') throw e;
      this.liste.set({ version: 0, expire: 0, etablissements: premiereListe() });
      await this.modifier(() => {});
    }
    await this.suivre();
  }
  async suivre(): Promise<void> { this.suivi.set(new Map((await this.serveur.referents()).map((r) => [r.id, r]))); }

  trouver(idCampus: string): { etablissement: Etablissement; campus: Campus } | null {
    for (const etablissement of this.liste()?.etablissements ?? []) for (const campus of etablissement.campus) if (campus.id === idCampus) return { etablissement, campus };
    return null;
  }

  /** Applique un changement, numérote, date, signe, puis publie. Rien ne change à l'écran si la publication échoue. */
  async modifier(changement: (etablissements: Etablissement[]) => void): Promise<void> {
    const { version, etablissements } = structuredClone(this.liste()!);
    changement(etablissements);
    const liste: ListeSignee = { version: version + 1, expire: Date.now() + VALIDITE, etablissements };
    const octets = new TextEncoder().encode(JSON.stringify(liste));
    try {
      await this.serveur.publier(octets, await this.crypto.appel('signerAnnuaire', octets, this.session.ouverte()!.cles.annuaire));
    } catch (e) {
      if (e instanceof Echec && e.code === 'CONFLIT') this.liste.set(await this.annuaire.charger(true));
      throw e;
    }
    this.annuaire.retenir(liste.version);
    this.liste.set(liste);
  }

  modifierReferent(id: string, changement: (r: Referent) => Referent): Promise<void> {
    return this.modifier((etablissements) => {
      for (const e of etablissements) for (const c of e.campus) c.referents = c.referents.map((r) => (r.id === id ? changement(r) : r));
    });
  }

  /** Code à remettre en main propre, valable 24 heures et une seule fois. */
  async inviter(id: string): Promise<{ code: string; expire: number }> {
    const code = tirerCode(6);
    return { code, ...(await this.serveur.creerActivation(id, code)) };
  }
}
