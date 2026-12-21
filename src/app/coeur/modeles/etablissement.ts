import { Referent } from './referent';
export interface ContactUrgence { libelle: string; numero: string | null }
export interface Etablissement { id: string; nom: string; referents: Referent[]; contacts: ContactUrgence[] }
