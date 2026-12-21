import { Injectable, computed, signal } from '@angular/core';
import { REGLAGES } from '../../config/reglages';
import { Brouillon } from '../modeles/dossier';
import { PieceJointe } from '../modeles/piece-jointe';
import { genererCode, genererId } from '../utilitaires/code';

/**
 * Brouillon du signalement : en mémoire vive seulement. Il survit à « Urgence » (même écran, même saisie)
 * et disparaît quand l'application est fermée, ce qui est voulu.
 */
@Injectable({ providedIn: 'root' })
export class BrouillonStore {
  readonly referentId = signal<string | undefined>(undefined);
  readonly texte = signal('');
  readonly pieces = signal<PieceJointe[]>([]);
  /** Code généré une seule fois : le même est réaffiché si l'on revient en arrière. */
  readonly code = signal<string | undefined>(undefined);
  readonly recopie = signal('');
  readonly garderAcces = signal(false);
  /** Format long : le groupe à recopier est tiré au hasard une seule fois. */
  readonly groupeVerif = signal<number | undefined>(undefined);
  readonly codeVerifie = signal(false);
  readonly idDepot = signal<string | undefined>(undefined);
  /** Sert à rouvrir la bonne étape dans « Continuer mon signalement ». */
  readonly etape = signal<'referent' | 'recit' | 'code' | 'envoi' | null>(null);

  readonly existe = computed(() => this.texte().trim().length > 0 || this.pieces().length > 0 || !!this.referentId());
  readonly aDuContenu = computed(() => this.texte().trim().length > 0 || this.pieces().length > 0);
  readonly texteValide = computed(() => this.texte().trim().length >= REGLAGES.RECIT_MIN);

  /** Génère le code une seule fois. */
  assurerCode(): string {
    let c = this.code();
    if (!c) { c = genererCode(); this.code.set(c); }
    return c;
  }

  assurerIdDepot(): string {
    let id = this.idDepot();
    if (!id) { id = genererId(); this.idDepot.set(id); }
    return id;
  }

  instantane(): Brouillon {
    return { referentId: this.referentId(), texte: this.texte(), pieces: this.pieces(), code: this.code(), garderAcces: this.garderAcces(), idDepot: this.assurerIdDepot() };
  }

  /** Vide le brouillon et les clés en mémoire, et libère les fichiers. */
  vider(): void {
    this.pieces().forEach((p) => delete p.blob);
    this.referentId.set(undefined);
    this.texte.set('');
    this.pieces.set([]);
    this.code.set(undefined);
    this.recopie.set('');
    this.garderAcces.set(false);
    this.groupeVerif.set(undefined);
    this.codeVerifie.set(false);
    this.idDepot.set(undefined);
    this.etape.set(null);
  }
}
