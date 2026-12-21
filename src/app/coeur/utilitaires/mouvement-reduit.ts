/** Vrai si l'utilisateur demande moins de mouvement. */
export function mouvementReduit(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
