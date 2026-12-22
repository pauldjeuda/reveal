import { Component, computed, inject, input, signal } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { NavController } from '@ionic/angular/nav-controller';
import { Administration, nouveauReferent } from '../coeur/administration';
import { type Referent, estOuvert } from '../coeur/annuaire';
import { RYTHME_MS, heure } from '../coeur/constantes';
import { expliquer } from '../coeur/textes';
import { Confirmation } from '../commun/confirmer';
import { Ecran } from '../commun/ecran';

@Component({
  selector: 'rv-admin-campus',
  imports: [Ecran, IonButton],
  template: `
    <rv-ecran action="verrouiller">
      @if (ici(); as x) {
        <h1>{{ x.campus.nom }}</h1>
        <p class="doux">{{ x.etablissement.nom }}, {{ x.campus.ville }}</p>
        @if (ouvert()) { <p class="note calme">Ce campus est ouvert : les étudiants peuvent écrire à ses deux référents.</p> }
        @else { <p class="note">Les étudiants verront ce campus quand ses deux référents seront confirmés.</p> }
        @if (erreur()) { <p class="note alerte" role="alert">{{ erreur() }}</p> }

        @for (r of x.campus.referents; track r.id) {
          <section class="choix">
            <div class="titre"><h2>{{ r.nom || 'Nom à renseigner' }}</h2><span class="etiquette" [class.neuf]="!r.cle">{{ etat(r) }}</span></div>
            <p class="doux">Référent {{ r.role }}{{ r.fonction && ', ' + r.fonction }}</p>
            @if (invitation(); as i) {
              @if (i.id === r.id && etat(r) === 'Code remis') {
                <div class="code" role="img" [attr.aria-label]="'Code d’activation : ' + i.code.split('').join(' ')">@for (c of i.code; track $index) { <span>{{ c }}</span> }</div>
                <p>Remettez ce code à {{ r.nom }} en main propre. Il sert une seule fois, jusqu’au {{ heure(i.expire) }}.</p>
              }
            }
            @if (!r.cle) {
              @if (admin.suivi().get(r.id)?.etat === 'a_confirmer') {
                <p>{{ r.nom }} a activé son espace. Retrouvez-vous au même endroit pour confirmer.</p>
                <ion-button expand="block" (click)="nav.navigateForward(['/admin/confirmer', r.id])">Confirmer {{ r.nom }}</ion-button>
              } @else if (invitation()?.id !== r.id || etat(r) !== 'Code remis') {
                <ion-button expand="block" [disabled]="attente()" (click)="inviter(r)">{{ etat(r) === 'Code remis' ? 'Créer un nouveau code' : 'Créer son code d’activation' }}</ion-button>
              }
            }
            <div class="titre">
              <button class="lien" (click)="nav.navigateForward(['/admin/referent', r.id])">Modifier</button>
              <button class="lien rouge" [disabled]="attente()" (click)="remplacer(r)">Remplacer</button>
            </div>
          </section>
        }
        <button class="lien" (click)="nav.navigateForward(['/admin/campus', id(), 'modifier'])">Modifier le campus</button>
        <button class="lien rouge" [disabled]="attente()" (click)="retirer()">Retirer ce campus</button>
      }
    </rv-ecran>
  `,
  styles: 'section { display: flex; flex-direction: column; gap: 10px } .titre { display: flex; justify-content: space-between; align-items: center; gap: 12px } .code span { height: 52px }',
})
export default class CampusAdmin {
  readonly id = input.required<string>();
  protected readonly nav = inject(NavController);
  protected readonly admin = inject(Administration);
  private readonly confirmation = inject(Confirmation);
  protected readonly ici = computed(() => this.admin.trouver(this.id()));
  protected readonly ouvert = computed(() => estOuvert(this.ici()!.campus));
  protected readonly invitation = signal<{ id: string; code: string; expire: number } | null>(null);
  protected readonly erreur = signal('');
  protected readonly attente = signal(false);
  protected readonly heure = heure;
  private minuterie?: ReturnType<typeof setInterval>;

  /** L'activation d'un référent apparaît seule pendant que l'écran est ouvert. */
  ionViewWillEnter(): void {
    const suivre = () => { if (this.admin.liste() && !document.hidden) this.admin.suivre().catch(() => {}); };
    suivre();
    this.minuterie = setInterval(suivre, RYTHME_MS / 3);
  }
  ionViewWillLeave(): void { clearInterval(this.minuterie); }

  protected etat(r: Referent): string {
    if (r.cle) return 'Confirmé';
    const s = this.admin.suivi().get(r.id);
    if (s?.etat === 'a_confirmer') return 'À confirmer';
    return s?.expire && s.expire > Date.now() ? 'Code remis' : 'À inviter';
  }

  protected inviter(r: Referent): Promise<void> {
    return this.faire(async () => {
      this.invitation.set({ id: r.id, ...(await this.admin.inviter(r.id)) });
      await this.admin.suivre();
    });
  }

  protected async remplacer(r: Referent): Promise<void> {
    if (!(await this.confirmation.demander(`Remplacer ${r.nom || 'cette personne'} ?`,
      'Son accès est coupé tout de suite. La personne suivante ne pourra pas lire ses dossiers. Le campus sera fermé aux étudiants jusqu’à la nouvelle confirmation.', 'Remplacer', 'Annuler', true))) return;
    const suivant = nouveauReferent(r.role);
    await this.faire(async () => {
      await this.admin.modifierReferent(r.id, () => suivant);
      await this.admin.suivre();
      this.nav.navigateForward(['/admin/referent', suivant.id]);
    });
  }

  protected async retirer(): Promise<void> {
    if (!(await this.confirmation.demander('Retirer ce campus ?', 'Ses deux référents perdent leur accès tout de suite, et les étudiants ne pourront plus leur écrire.', 'Retirer', 'Garder', true))) return;
    await this.faire(async () => {
      await this.admin.modifier((etablissements) => {
        for (const e of etablissements) e.campus = e.campus.filter((c) => c.id !== this.id());
        for (let i = etablissements.length; i--;) if (!etablissements[i].campus.length) etablissements.splice(i, 1);
      });
      this.nav.navigateBack('/admin');
    });
  }

  private async faire(action: () => Promise<void>): Promise<void> {
    this.attente.set(true);
    this.erreur.set('');
    try { await action(); } catch (e) {
      this.erreur.set(expliquer(e, 'Le changement n’a pas abouti.', { CONFLIT: 'La liste a changé entre-temps. Vérifiez, puis recommencez.' }));
    }
    this.attente.set(false);
  }
}
