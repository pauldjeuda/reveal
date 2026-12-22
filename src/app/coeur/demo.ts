import type { Ecole, Referent } from './serveur';

/**
 * Valeurs de démonstration, à retirer quand le vrai serveur arrivera.
 * La clé qui signe l'annuaire est ici dans l'application : acceptable seulement parce que tout est fictif.
 * En service réel, elle reste sur l'ordinateur de l'administrateur.
 */
export const DEMO = true;
export const GRAINE_ANNUAIRE_DEMO = '5f2ee62d2b663c83d74a808bfe45c18ca9f09204253e5b2053844441181cc3ab';
export const CODE_ACTIVATION_DEMO = 'REVA24';
export const SECOURS_DEMO = 'FBYBYTA21SKN30KD0MRQDV2QTHMX';

export interface ReferentDemo extends Omit<Referent, 'cle'> { activation?: string; secours?: string }

export const REFERENTS_DEMO: ReferentDemo[] = [
  { id: 'A1', role: 'titulaire', nom: 'Mme Claire Exemple', fonction: 'assistante sociale', activation: CODE_ACTIVATION_DEMO },
  { id: 'A2', role: 'suppléant', nom: 'M. Paul Modèle', fonction: 'médecin du campus', secours: 'A9BN4JWYC7HVS6F16S03C30WEWBV' },
  { id: 'B1', role: 'titulaire', nom: 'Mme Anne Modèle', fonction: 'psychologue', secours: SECOURS_DEMO },
  { id: 'B2', role: 'suppléant', nom: 'M. Jean Exemple', fonction: 'conseiller d’orientation', secours: 'YBGMSBGGMQBGFN4QVX7WNEM8F2PB' },
];

/** Chaque établissement cite ses deux référents. Il devient trouvable quand leurs deux clés sont vérifiées. */
export const ECOLES_DEMO: (Omit<Ecole, 'referents'> & { referents: [string, string] })[] = [
  { id: 'A', nom: 'Université Exemple A', sigle: 'UEA', ville: 'Yaoundé', campus: 'campus principal', ecoute: '', referents: ['A1', 'A2'] },
  { id: 'B', nom: 'Université Exemple B', sigle: 'UEB', ville: 'Douala', campus: 'campus centre', ecoute: '', referents: ['B1', 'B2'] },
];
