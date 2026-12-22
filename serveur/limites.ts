/** Compte des événements par clé dans une fenêtre de temps. Tout reste en mémoire, aucune adresse n'est écrite. */
export class Limite {
  private readonly compteurs = new Map<string, { n: number; fin: number }>();
  private readonly max: number;
  private readonly duree: number;
  constructor(max: number, duree: number) { this.max = max; this.duree = duree; }

  atteinte(cle: string): boolean {
    const c = this.compteurs.get(cle);
    return !!c && c.fin > Date.now() && c.n >= this.max;
  }
  compter(cle: string, n = 1): void {
    const maintenant = Date.now();
    const c = this.compteurs.get(cle);
    if (c && c.fin > maintenant) c.n += n;
    else this.compteurs.set(cle, { n, fin: maintenant + this.duree });
  }
  nettoyer(): void {
    const maintenant = Date.now();
    for (const [cle, { fin }] of this.compteurs) if (fin <= maintenant) this.compteurs.delete(cle);
  }
}
