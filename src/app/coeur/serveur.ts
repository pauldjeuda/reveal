import type { Chiffre } from './protocole';

/** Contrat du serveur. Il ne reçoit que des octets chiffrés. Le vrai serveur remplacera `ServeurSimule`. */
export interface MessageRecu extends Chiffre { le: number }
export interface DossierChiffre {
  id: string;
  referent: string;
  enveloppe: Uint8Array;
  casier: Uint8Array;
  /** Nombre de messages de l'étudiant déjà lus par le référent. */
  lus: number;
  clos: number | null;
  messages: MessageRecu[];
}
export interface Depot extends Pick<DossierChiffre, 'id' | 'referent' | 'enveloppe' | 'casier'> { jeton: string; message: Chiffre }
export interface Fichier { id: string; corps: Uint8Array }

export interface Referent { id: string; role: 'titulaire' | 'suppléant'; nom: string; fonction: string; cle: string }
export interface Ecole { id: string; nom: string; sigle: string; ville: string; campus: string; ecoute: string; referents: Referent[] }
export interface Annuaire { version: number; expire: number; ecoles: Ecole[] }

export type CodeEchec =
  | 'RESEAU' | 'ANNUAIRE_REFUSE'
  | 'CODE_INCONNU' | 'CODE_PRIS' | 'TROP_ESSAIS'
  | 'ACTIVATION' | 'REFERENT_INCONNU' | 'DESACTIVE';
export class Echec extends Error {
  constructor(readonly code: CodeEchec) { super(code); }
}

export abstract class Serveur {
  abstract annuaire(): Promise<{ octets: Uint8Array; signature: Uint8Array }>;

  /** Sans effet si le dossier `id` existe déjà : réessayer après une coupure ne crée jamais de doublon. */
  abstract deposer(depot: Depot, fichiers: Fichier[]): Promise<void>;
  abstract ouvrir(jeton: string): Promise<DossierChiffre>;
  /** Un message de l'étudiant rouvre un dossier clos. */
  abstract envoyer(dossier: string, message: Chiffre, fichiers: Fichier[]): Promise<void>;
  abstract fichier(id: string): Promise<Uint8Array>;

  /** Échange un code d'activation, à usage unique, contre l'identifiant du référent. */
  abstract activer(code: string, cle: Uint8Array): Promise<string>;
  /** Identifiant du référent actif qui possède cette clé, et si l'administrateur l'a vérifiée. */
  abstract referent(cle: Uint8Array): Promise<{ id: string; verifie: boolean }>;
  /** Vrai quand l'administrateur a comparé la clé et signé l'annuaire. */
  abstract cleVerifiee(id: string): Promise<boolean>;
  abstract dossiers(referent: string): Promise<DossierChiffre[]>;
  abstract marquerLus(dossier: string, lus: number): Promise<void>;
  abstract clore(dossier: string): Promise<void>;
}
