import { Component, computed, inject, input, signal } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { NavController } from '@ionic/angular/nav-controller';
import { Administration, nouveauCampus } from '../coeur/administration';
import { identifiant } from '../coeur/constantes';
import { expliquer } from '../coeur/textes';
import { Ecran } from '../commun/ecran';

type Sujet = 'etablissement' | 'nouvel-etablissement' | 'campus' | 'nouveau-campus' | 'referent';
interface Champ { cle: string; libelle: string; facultatif?: true; tel?: true }

const ETABLISSEMENT: Champ[] = [
  { cle: 'nom', libelle: 'Nom de l’établissement' }, { cle: 'sigle', libelle: 'Sigle' },
  { cle: 'ecoute', libelle: 'Téléphone de la cellule d’écoute', facultatif: true, tel: true },
];
const CAMPUS: Champ[] = [{ cle: 'campus', libelle: 'Nom du campus' }, { cle: 'ville', libelle: 'Ville' }];
const REFERENTS: Champ[] = [{ cle: 'titulaire', libelle: 'Nom du référent titulaire' }, { cle: 'suppleant', libelle: 'Nom du référent suppléant' }];
const FICHES: Record<Sujet, { titre: string; champs: Champ[] }> = {
  etablissement: { titre: 'Modifier l’établissement', champs: ETABLISSEMENT },
  'nouvel-etablissement': { titre: 'Ajouter un établissement', champs: [...ETABLISSEMENT, ...CAMPUS, ...REFERENTS] },
  campus: { titre: 'Modifier le campus', champs: CAMPUS },
  'nouveau-campus': { titre: 'Ajouter un campus', champs: [...CAMPUS, ...REFERENTS] },
  referent: { titre: 'Modifier le référent', champs: [{ cle: 'nom', libelle: 'Nom affiché aux étudiants' }, { cle: 'fonction', libelle: 'Fonction, par exemple psychologue', facultatif: true }] },
};
const TELEPHONE = /^\+?[0-9 ]{3,20}$/;

/** Un seul formulaire pour toutes les fiches. */
@Component({
  selector: 'rv-fiche',
  imports: [Ecran, IonButton],
  template: `
    <rv-ecran action="verrouiller">
      <h1>{{ fiche().titre }}</h1>
      @for (c of fiche().champs; track c.cle) {
        <label>{{ c.libelle }}{{ c.facultatif ? ' (facultatif)' : '' }}
          <input class="champ" [type]="c.tel ? 'tel' : 'text'" autocomplete="off" maxlength="80" [value]="valeurs()[c.cle] ?? ''" (input)="saisir(c.cle, $any($event.target).value)">
        </label>
        @if (c.tel && valeurs()[c.cle] && !telephone.test(valeurs()[c.cle])) { <p class="note alerte" role="alert">Écrivez un numéro, par exemple 6 99 00 00 00.</p> }
      }
      @if (erreur()) { <p class="note alerte" role="alert">{{ erreur() }}</p> }
      <ion-button pied expand="block" [disabled]="!valide() || attente()" (click)="enregistrer()">{{ attente() ? 'Enregistrement…' : 'Enregistrer' }}</ion-button>
    </rv-ecran>
  `,
})
export default class Fiche {
  readonly sujet = input.required<Sujet>();
  readonly id = input('');
  private readonly nav = inject(NavController);
  private readonly admin = inject(Administration);
  protected readonly telephone = TELEPHONE;
  protected readonly fiche = computed(() => FICHES[this.sujet()]);
  protected readonly valeurs = signal<Record<string, string>>({});
  protected readonly erreur = signal('');
  protected readonly attente = signal(false);
  protected readonly valide = computed(() => this.fiche().champs.every(({ cle, facultatif, tel }) => {
    const v = this.valeurs()[cle]?.trim();
    return v ? !tel || TELEPHONE.test(v) : facultatif;
  }));

  ngOnInit(): void {
    for (const e of this.admin.liste()?.etablissements ?? []) {
      if (this.sujet() === 'etablissement' && e.id === this.id()) this.valeurs.set({ nom: e.nom, sigle: e.sigle, ecoute: e.ecoute });
      for (const c of e.campus) {
        if (this.sujet() === 'campus' && c.id === this.id()) this.valeurs.set({ campus: c.nom, ville: c.ville });
        for (const r of c.referents) if (this.sujet() === 'referent' && r.id === this.id()) this.valeurs.set({ nom: r.nom, fonction: r.fonction });
      }
    }
  }
  protected saisir(cle: string, v: string): void { this.valeurs.update((x) => ({ ...x, [cle]: v })); }

  protected async enregistrer(): Promise<void> {
    const v = Object.fromEntries(this.fiche().champs.map(({ cle }) => [cle, (this.valeurs()[cle] ?? '').trim()]));
    this.attente.set(true);
    this.erreur.set('');
    try {
      await this.appliquer(v);
      this.nav.pop();
    } catch (e) {
      this.erreur.set(expliquer(e, 'L’enregistrement n’a pas abouti.', { CONFLIT: 'La liste a changé entre-temps. Vérifiez, puis recommencez.' }));
    }
    this.attente.set(false);
  }

  private appliquer(v: Record<string, string>): Promise<void> {
    const id = this.id();
    switch (this.sujet()) {
      case 'referent': return this.admin.modifierReferent(id, (r) => ({ ...r, nom: v['nom'], fonction: v['fonction'] }));
      case 'campus': return this.admin.modifier((l) => { for (const e of l) for (const c of e.campus) if (c.id === id) Object.assign(c, { nom: v['campus'], ville: v['ville'] }); });
      case 'etablissement': return this.admin.modifier((l) => { Object.assign(l.find((e) => e.id === id)!, v); });
    }
    const campus = nouveauCampus(v['campus'], v['ville'], v['titulaire'], v['suppleant']);
    if (this.sujet() === 'nouveau-campus') return this.admin.modifier((l) => { l.find((e) => e.id === id)!.campus.push(campus); });
    return this.admin.modifier((l) => { l.push({ id: identifiant(), nom: v['nom'], sigle: v['sigle'], ecoute: v['ecoute'], campus: [campus] }); });
  }
}
