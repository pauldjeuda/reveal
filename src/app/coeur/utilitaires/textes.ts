import { Pipe, PipeTransform } from '@angular/core';
import fr from '../../../assets/textes/fr.json';

type Arbre = { [cle: string]: string | Arbre };
const NBSP = '\u00A0';

/** Cherche un texte par clé « ecran.cle » et remplace {n}. Ajoute l'espace insécable avant ? ! : ; */
export function t(cle: string, vars: Record<string, string | number> = {}): string {
  let noeud: string | Arbre | undefined = fr as Arbre;
  for (const part of cle.split('.')) {
    noeud = typeof noeud === 'object' ? noeud[part] : undefined;
  }
  if (typeof noeud !== 'string') return cle;
  return noeud
    .replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''))
    .replace(/ ([?!:;])/g, `${NBSP}$1`);
}

@Pipe({ name: 't' })
export class TextePipe implements PipeTransform {
  transform(cle: string, vars?: Record<string, string | number>): string {
    return t(cle, vars);
  }
}
