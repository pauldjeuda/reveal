import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject } from '@angular/core';
import { ROUTES } from '../config/routes';
import { RvEntete } from '../composants/rv-entete';
import { ReglagesPersistants } from '../coeur/etat/reglages-persistants';
import { NavService } from '../coeur/utilitaires/nav.service';
import { TextePipe } from '../coeur/utilitaires/textes';
import urgence from '../../assets/urgence.json';

interface Entree { libelle: string; numero: string | null; etab: boolean }

/** E10 : les numéros viennent de assets/urgence.json. Aucun numéro n'est inventé. */
@Component({
  selector: 'rv-urgence',
  imports: [RvEntete, TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <div class="ecran" [class]="entree">
    <rv-entete action="aucune" />
    <div class="corps">
      <h1 class="t-ecran">{{ 'urgence.titre' | t }}</h1>
      <p class="question">{{ 'urgence.question' | t }}</p>
      <p class="texte-doux">{{ 'urgence.texte' | t }}</p>
      @for (c of contacts(); track c.libelle) {
        <div class="contact">
          <div><div class="lib">{{ c.libelle }}</div><div class="num" [class.vide]="!c.numero">{{ c.numero ?? (c.etab ? ('urgence.numeroEtab' | t) : ('urgence.numeroAVerifier' | t)) }}</div></div>
          <a class="appeler pressable" [class.inactif]="!c.numero" [attr.href]="c.numero ? 'tel:' + c.numero : null" [attr.aria-disabled]="!c.numero"
             [attr.aria-label]="('urgence.appelerPrecis' | t: { nom: c.libelle })" (click)="!c.numero && $event.preventDefault()">{{ 'urgence.appeler' | t }}</a>
        </div>
      }
      <p class="texte-aide pied-texte">{{ 'urgence.pied' | t }}</p>
    </div>
  </div>`,
  styles: `
  .question { font-size: 1.25rem; font-weight: 700; color: var(--r-alerte-texte); }
  .contact { display: flex; align-items: center; justify-content: space-between; gap: 12px; background: var(--r-surface); border: 2px solid var(--r-bord); border-radius: var(--r-rayon-carte); padding: 16px 16px 16px 20px; }
  .lib { font-weight: 700; } .num { color: var(--r-texte-doux); font-size: 1.0625rem; } .num.vide { font-size: .9375rem; }
  .appeler { min-width: 104px; min-height: 48px; display: flex; align-items: center; justify-content: center; border-radius: 16px; background: var(--r-danger); color: #fff; font-weight: 700; text-decoration: none; }
  .appeler.inactif { background: var(--r-desactive-fond); color: var(--r-desactive-texte); }
  .pied-texte { text-align: center; }
  `,
})
export class UrgencePage {
  private readonly nav = inject(NavService);
  private readonly persistant = inject(ReglagesPersistants);
  protected readonly entree = this.nav.classeEntree();
  private readonly nationaux: Entree[] = (urgence.contacts as Array<{ libelle: string; numero: string | null }>).map((c) => ({ ...c, etab: false }));

  /** Numéros nationaux, puis contacts de l'établissement une fois l'affiche scannée. */
  protected readonly contacts = computed<Entree[]>(() => {
    const e = this.persistant.etablissement();
    if (!e) return this.nationaux;
    const deLEtab: Entree[] = e.contacts.length
      ? e.contacts.map((c) => ({ libelle: c.libelle, numero: c.numero, etab: true }))
      : [{ libelle: 'Sécurité du campus', numero: null, etab: true }, { libelle: 'Cellule d’écoute', numero: null, etab: true }];
    return [...this.nationaux, ...deLEtab];
  });

  constructor() { this.nav.surRetour(() => this.nav.retourCommun(ROUTES.accueil), inject(DestroyRef)); }
}
