import { Injectable, inject } from '@angular/core';
import { Dossier, Statut } from '../modeles/dossier';
import { Message } from '../modeles/message';
import { PieceJointe } from '../modeles/piece-jointe';
import { normaliserCode } from '../utilitaires/code';
import { CodeActivationInvalide, CodeInconnu, EspaceDesactive, HorsConnexion, PhraseIncorrecte } from '../services/erreurs';
import { EspaceReferentService } from '../services/referent.service';
import { BaseFictive } from './base-fictive';
import { DEMO, codeDemo } from './donnees';

const norm = (p: string): string => p.trim().replace(/\s+/g, ' ').toLowerCase();

/** Implémentation en mémoire du contrat référent. */
@Injectable()
export class EspaceReferentFictif extends EspaceReferentService {
  private readonly base = inject(BaseFictive);

  private reseau(): void {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new HorsConnexion();
  }

  override async activer(code: string, phrase: string): Promise<{ codeSecours: string }> {
    await this.base.attendre();
    if (normaliserCode(code) !== normaliserCode(DEMO.activation)) throw new CodeActivationInvalide();
    const codeSecours = codeDemo('secours');
    this.base.espace = { actif: true, phrase: norm(phrase), codeSecours };
    return { codeSecours };
  }

  override async deverrouiller(phrase: string): Promise<void> {
    await this.base.attendre();
    if (norm(phrase) === norm(DEMO.phraseDesactivee)) throw new EspaceDesactive();
    // En démonstration, la phrase de démonstration est toujours acceptée, même sans activation.
    if (norm(phrase) !== this.base.espace.phrase && norm(phrase) !== norm(DEMO.phrase)) throw new PhraseIncorrecte();
    this.base.referentOuvert = true;
  }

  override async restaurer(codeSecours: string, nouvellePhrase: string): Promise<void> {
    await this.base.attendre();
    if (normaliserCode(codeSecours) !== normaliserCode(codeDemo('secours'))) throw new CodeInconnu();
    this.base.espace = { actif: true, phrase: norm(nouvellePhrase), codeSecours: codeDemo('secours') };
    this.base.referentOuvert = true;
  }

  override async verifierCodeSecours(code: string): Promise<boolean> {
    await this.base.attendre(200, 500);
    return normaliserCode(code) === normaliserCode(codeDemo('secours'));
  }

  override async lister(): Promise<Dossier[]> {
    this.reseau();
    await this.base.attendre(250, 600);
    this.base.referentOuvert = true;
    return this.base.copie(this.base.dossiers);
  }

  override async ouvrir(id: string): Promise<Dossier> {
    this.reseau();
    await this.base.attendre(250, 600);
    const d = this.base.trouver(id);
    if (!d) throw new CodeInconnu();
    d.messages.filter((m) => m.sens === 'etudiant').forEach((m) => (m.lu = true));
    if (d.statut === 'nouveau') d.statut = 'en_cours';
    return this.base.copie(d);
  }

  override async repondre(id: string, texte: string, pieces: PieceJointe[]): Promise<Message> {
    this.reseau();
    await this.base.attendre();
    const d = this.base.trouver(id);
    if (!d) throw new CodeInconnu();
    const m = this.base.ajouter(d, { sens: 'referent', texte, le: new Date(), etat: 'envoye', pieces: pieces.map((p) => ({ ...p })), lu: false });
    if (d.statut === 'nouveau') d.statut = 'en_cours';
    return this.base.copie(m);
  }

  override async changerStatut(id: string, statut: Statut): Promise<void> {
    await this.base.attendre(200, 500);
    const d = this.base.trouver(id);
    if (!d) throw new CodeInconnu();
    d.statut = statut;
    if (statut === 'clos') d.closLe = new Date();
    else delete d.closLe;
  }

  override empreinte(): string { return '4F2A91CE07BDC83E5A16E2F9'; }
  override verrouiller(): void { /* Rien à garder côté fictif : l'état est dans les stores. */ }
}
