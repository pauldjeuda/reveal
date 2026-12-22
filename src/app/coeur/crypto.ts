import { Injectable } from '@angular/core';

type Protocole = typeof import('./protocole');

/** Appelle une fonction du protocole dans le fil de chiffrement. La promesse est rejetée si la fonction échoue. */
@Injectable({ providedIn: 'root' })
export class Crypto {
  private readonly fil = new Worker(new URL('./crypto.worker', import.meta.url), { type: 'module' });
  private readonly attente = new Map<number, { oui: (r: any) => void; non: (e: Error) => void }>();
  private dernier = 0;

  constructor() {
    this.fil.onmessage = ({ data: { id, resultat, echec } }) => {
      const { oui, non } = this.attente.get(id)!;
      this.attente.delete(id);
      echec ? non(new Error('crypto')) : oui(resultat);
    };
  }

  appel<N extends keyof Protocole>(nom: N, ...args: Parameters<Protocole[N]>): Promise<ReturnType<Protocole[N]>> {
    return new Promise((oui, non) => {
      this.attente.set(++this.dernier, { oui, non });
      this.fil.postMessage({ id: this.dernier, nom, args });
    });
  }
}
