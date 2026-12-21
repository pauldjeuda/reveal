import { Injectable } from '@angular/core';
import { REGLAGES } from '../../config/reglages';
import { Dossier } from '../modeles/dossier';
import { Message } from '../modeles/message';
import { genererId, normaliserCode } from '../utilitaires/code';
import { codesDeDemo, jeuDeDossiers } from './donnees';

/**
 * Mémoire partagée des services fictifs. Tout est en mémoire vive : fermer l'application remet tout à zéro.
 * Les deux espaces partagent les mêmes données : un signalement envoyé côté étudiant apparaît côté référent.
 */
@Injectable({ providedIn: 'root' })
export class BaseFictive {
  readonly dossiers: Dossier[] = jeuDeDossiers();
  private readonly codes = new Map<string, string>(codesDeDemo().map(([c, id]) => [normaliserCode(c), id]));
  readonly depots = new Map<string, string>();
  readonly echecsFaits = new Set<string>();
  /** Vrai dès que l'espace référent a été ouvert : la réponse automatique n'arrive plus. */
  referentOuvert = false;
  espace = { actif: false, phrase: '', codeSecours: '' };
  private suite = 100;

  attendre(min = 400, max = 900): Promise<void> {
    const ms = min + Math.random() * (max - min);
    return new Promise((r) => setTimeout(r, ms));
  }

  trouverParCode(code: string): Dossier | undefined {
    const id = this.codes.get(normaliserCode(code));
    return id ? this.dossiers.find((d) => d.id === id) : undefined;
  }

  trouver(id: string): Dossier | undefined { return this.dossiers.find((d) => d.id === id); }

  enregistrerCode(code: string, dossierId: string): void { this.codes.set(normaliserCode(code), dossierId); }

  nouvelId(): string { return `m${++this.suite}-${genererId().slice(0, 4)}`; }

  copie<T>(x: T): T { return structuredClone(x); }

  prochainNumero(d: Dossier): number { return d.messages.reduce((n, x) => Math.max(n, x.numero), 0) + 1; }

  ajouter(d: Dossier, m: Omit<Message, 'id' | 'numero'>): Message {
    const message: Message = { ...m, id: this.nouvelId(), numero: this.prochainNumero(d) };
    d.messages.push(message);
    return message;
  }

  /** Une réponse automatique du référent arrive 8 s après un premier message, si personne n'a ouvert l'espace référent. */
  planifierReponseAutomatique(dossierId: string): void {
    setTimeout(() => {
      const d = this.trouver(dossierId);
      if (!d || this.referentOuvert || d.messages.some((x) => x.sens === 'referent')) return;
      this.ajouter(d, {
        sens: 'referent', le: new Date(), etat: 'envoye', pieces: [], lu: false,
        texte: 'Merci de m’avoir écrit. Vous n’avez pas à me dire votre nom. Êtes-vous en sécurité aujourd’hui ?',
      });
      if (d.statut === 'nouveau') d.statut = 'en_cours';
    }, 8000);
  }

  get jourFinConservation(): number { return REGLAGES.CONSERVATION_CLOS_J; }
}
