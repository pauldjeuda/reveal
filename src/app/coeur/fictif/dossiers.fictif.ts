import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Brouillon, Dossier, Progression } from '../modeles/dossier';
import { Message } from '../modeles/message';
import { PieceJointe } from '../modeles/piece-jointe';
import { genererId } from '../utilitaires/code';
import { CodeInconnu, HorsConnexion, ServiceIndisponible } from '../services/erreurs';
import { DossiersService } from '../services/dossiers.service';
import { BaseFictive } from './base-fictive';

/** Implémentation en mémoire du contrat étudiant. Latence simulée de 400 à 900 ms. */
@Injectable()
export class DossiersFictif extends DossiersService {
  private readonly base = inject(BaseFictive);
  private readonly echecsMessages = new Set<string>();

  private verifierReseau(): void {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new HorsConnexion();
  }

  override deposer(b: Brouillon): Observable<Progression> {
    return new Observable<Progression>((abonne) => {
      const minuteurs: ReturnType<typeof setTimeout>[] = [];
      const idDepot = b.idDepot ?? genererId();
      const lent = b.texte.includes('#lent');
      const duree = lent ? 6000 : 400 + Math.random() * 500;
      const etapes = 5;
      try { this.verifierReseau(); } catch (e) { abonne.error(e); return; }

      for (let i = 1; i <= etapes; i++) {
        minuteurs.push(setTimeout(() => {
          // L'envoi échoue une fois quand le texte contient #echec.
          if (b.texte.includes('#echec') && i === 3 && !this.base.echecsFaits.has(idDepot)) {
            this.base.echecsFaits.add(idDepot);
            abonne.error(new ServiceIndisponible());
            return;
          }
          abonne.next(Math.round((i / etapes) * 100));
          if (i === etapes) {
            this.creer(b, idDepot);
            abonne.complete();
          }
        }, (duree / etapes) * i));
      }
      return () => minuteurs.forEach(clearTimeout);
    });
  }

  /** Crée le dossier une seule fois par identifiant d'envoi. */
  private creer(b: Brouillon, idDepot: string): void {
    if (this.base.depots.has(idDepot)) return;
    const id = `d-${genererId()}`;
    const court = (b.code ?? genererId()).slice(0, 4).toUpperCase();
    const dossier: Dossier = {
      id, court, referentId: b.referentId ?? 'T1', statut: 'nouveau', creeLe: new Date(),
      messages: [{
        id: this.base.nouvelId(), sens: 'etudiant', numero: 1, texte: b.texte, le: new Date(), etat: 'envoye',
        pieces: b.pieces.map((p) => ({ ...p })), lu: false,
      }],
    };
    this.base.dossiers.push(dossier);
    this.base.depots.set(idDepot, id);
    if (b.code) this.base.enregistrerCode(b.code, id);
    this.base.planifierReponseAutomatique(id);
  }

  override async ouvrir(code: string): Promise<Dossier> {
    this.verifierReseau();
    await this.base.attendre();
    const d = this.base.trouverParCode(code);
    if (!d) throw new CodeInconnu(); // Même réponse pour un dossier supprimé : on ne dit jamais s'il a existé.
    return this.base.copie(d);
  }

  override async envoyer(dossierId: string, texte: string, pieces: PieceJointe[]): Promise<Message> {
    this.verifierReseau();
    const d = this.base.trouver(dossierId);
    if (!d) throw new CodeInconnu();
    await this.base.attendre(400, texte.includes('#lent') ? 6000 : 900);
    const cle = `${dossierId}:${texte}`;
    if (texte.includes('#echec') && !this.echecsMessages.has(cle)) {
      this.echecsMessages.add(cle);
      throw new ServiceIndisponible();
    }
    const message = this.base.ajouter(d, { sens: 'etudiant', texte, le: new Date(), etat: 'envoye', pieces: pieces.map((p) => ({ ...p })), lu: false });
    if (d.statut === 'clos') { d.statut = 'en_cours'; delete d.closLe; } // Écrire dans un dossier clos le rouvre.
    return this.base.copie(message);
  }

  override async revelerIdentite(dossierId: string, nom: string): Promise<void> {
    this.verifierReseau();
    await this.base.attendre();
    const d = this.base.trouver(dossierId);
    if (!d) throw new CodeInconnu();
    d.identite = nom.trim();
    d.identiteLe = new Date();
  }

  override async actualiser(dossierId: string): Promise<Dossier> {
    this.verifierReseau();
    await this.base.attendre(150, 350);
    const d = this.base.trouver(dossierId);
    if (!d) throw new CodeInconnu();
    return this.base.copie(d);
  }

  override async marquerLus(dossierId: string): Promise<void> {
    this.base.trouver(dossierId)?.messages.filter((x) => x.sens === 'referent').forEach((x) => (x.lu = true));
  }
}
