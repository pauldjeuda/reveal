/** Base SQLite : un fichier, des transactions complètes, des contraintes vérifiées par la base elle-même. */
import * as sqlite from 'node:sqlite';

const SCHEMA = `
  CREATE TABLE annuaires (
    version INTEGER PRIMARY KEY, octets BLOB NOT NULL, signature BLOB NOT NULL, le INTEGER NOT NULL
  ) STRICT;

  CREATE TABLE referents (
    id TEXT PRIMARY KEY,
    etat TEXT NOT NULL CHECK (etat IN ('a_activer', 'a_confirmer', 'actif', 'desactive')),
    cle BLOB UNIQUE CHECK (length(cle) = 32),
    connexion BLOB UNIQUE CHECK (length(connexion) = 32),
    activation BLOB UNIQUE,
    activation_expire INTEGER,
    CHECK (etat IN ('a_activer', 'desactive') OR (cle IS NOT NULL AND connexion IS NOT NULL))
  ) STRICT;

  CREATE TABLE dossiers (
    id TEXT PRIMARY KEY,
    referent TEXT NOT NULL REFERENCES referents (id),
    jeton BLOB NOT NULL UNIQUE,
    enveloppe BLOB NOT NULL,
    casier BLOB NOT NULL,
    lus INTEGER NOT NULL DEFAULT 0,
    clos INTEGER,
    activite INTEGER NOT NULL
  ) STRICT;
  CREATE INDEX dossiers_referent ON dossiers (referent);

  CREATE TABLE messages (
    dossier TEXT NOT NULL REFERENCES dossiers (id) ON DELETE CASCADE,
    sens TEXT NOT NULL CHECK (sens IN ('E', 'R')),
    n INTEGER NOT NULL CHECK (n > 0),
    id TEXT NOT NULL UNIQUE,
    corps BLOB NOT NULL,
    le INTEGER NOT NULL,
    PRIMARY KEY (dossier, sens, n)
  ) STRICT;

  CREATE TABLE fichiers (
    id TEXT PRIMARY KEY,
    dossier TEXT REFERENCES dossiers (id) ON DELETE CASCADE,
    taille INTEGER NOT NULL,
    le INTEGER NOT NULL
  ) STRICT;
  CREATE INDEX fichiers_dossier ON fichiers (dossier);

  CREATE TABLE sessions (
    jeton BLOB PRIMARY KEY,
    role TEXT NOT NULL CHECK (role IN ('referent', 'admin')),
    sujet TEXT NOT NULL,
    expire INTEGER NOT NULL
  ) STRICT;
`;
const VERSION = 1;
/** Le nom de la classe change selon la version de Node. */
const Classe: typeof sqlite.DatabaseSync = (sqlite as any).DatabaseSync ?? (sqlite as any).Database;

export type Valeur = string | number | bigint | null | Uint8Array;

export class Base {
  private readonly db: sqlite.DatabaseSync;
  private readonly requetes = new Map<string, sqlite.StatementSync>();

  constructor(fichier: string) {
    this.db = new Classe(fichier);
    this.db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA foreign_keys = ON; PRAGMA secure_delete = ON; PRAGMA busy_timeout = 5000');
    const { user_version: v } = this.lire<{ user_version: number }>('PRAGMA user_version')!;
    if (v > VERSION) throw new Error('Cette base vient d’une version plus récente de Reveal.');
    if (v === 0) this.transaction(() => { this.db.exec(SCHEMA); this.db.exec(`PRAGMA user_version = ${VERSION}`); });
  }

  /** Chaque requête est préparée une seule fois. */
  private preparer(sql: string): sqlite.StatementSync {
    let r = this.requetes.get(sql);
    if (!r) this.requetes.set(sql, (r = this.db.prepare(sql)));
    return r;
  }
  lire<T>(sql: string, ...v: Valeur[]): T | undefined { return this.preparer(sql).get(...v) as T | undefined; }
  tous<T>(sql: string, ...v: Valeur[]): T[] { return this.preparer(sql).all(...v) as T[]; }
  /** Renvoie le nombre de lignes changées. */
  ecrire(sql: string, ...v: Valeur[]): number { return Number(this.preparer(sql).run(...v).changes); }

  /** Tout réussit ou rien n'est écrit. */
  transaction<T>(f: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const r = f();
      this.db.exec('COMMIT');
      return r;
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
  }
  copier(fichier: string): void { this.preparer('VACUUM INTO ?').run(fichier); }
  fermer(): void { this.db.close(); }
}
