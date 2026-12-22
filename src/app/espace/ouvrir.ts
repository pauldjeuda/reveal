import { Component, computed, inject, signal } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { NavController } from '@ionic/angular/nav-controller';
import { type Coffre, Session } from '../coeur/session';
import { expliquer } from '../coeur/textes';
import { Confirmation } from '../commun/confirmer';
import { Ecran } from '../commun/ecran';
import { nettoyer } from '../commun/phrase-secrete';

@Component({
  selector: 'rv-ouvrir',
  imports: [Ecran, IonButton],
  template: `
    <rv-ecran [retour]="false" action="">
      <img src="logo/logo-3d.svg" alt="" width="84" height="84">
      <h1>Espace professionnel</h1>
      @if (session.coffres().length && !autre()) {
        @if (session.coffres().length > 1) {
          <div role="radiogroup" aria-label="Espaces sur ce téléphone" class="liste">
            @for (c of session.coffres(); track c.id) {
              <button class="choix" role="radio" [attr.aria-checked]="c === choisi()" (click)="choix.set(c.id); erreur.set('')"><strong>{{ c.nom }}</strong></button>
            }
          </div>
        } @else { <p class="doux">{{ choisi()?.nom }}</p> }
        <label>Phrase secrète
          <input class="champ" type="password" autocomplete="off" [value]="phrase()" (input)="phrase.set($any($event.target).value); erreur.set('')" (keyup.enter)="ouvrir()">
        </label>
        @if (erreur()) { <p class="note alerte" role="alert">{{ erreur() }}</p> }
        <ion-button expand="block" [disabled]="!phrase() || attente()" (click)="ouvrir()">{{ attente() ? 'Ouverture…' : 'Ouvrir' }}</ion-button>
        <button class="lien" (click)="autre.set(true)">Phrase oubliée ou autre espace</button>
        <p class="doux pousse">L’espace se ferme après 2 minutes sans activité.</p>
      } @else {
        <p class="doux">Réservé aux référents et à l’administrateur.</p>
        <button class="choix" (click)="nav.navigateForward('/espace/activer')"><strong>Activer mon espace</strong><br><span class="doux">Je suis référent et l’administrateur m’a remis un code à 6 caractères.</span></button>
        <button class="choix" (click)="nav.navigateForward('/espace/retrouver')"><strong>Utiliser mon code de secours</strong><br><span class="doux">Je suis administrateur, ou référent avec un nouveau téléphone.</span></button>
        @if (session.coffres().length) {
          <button class="lien" (click)="autre.set(false)">Revenir à mon espace</button>
          <button class="lien rouge" (click)="retirer()">Retirer un espace de ce téléphone</button>
        }
      }
      <button pied class="lien" (click)="nav.navigateRoot('/accueil')">Quitter</button>
    </rv-ecran>
  `,
  styles: 'img { margin-left: -8px } .liste { display: flex; flex-direction: column; gap: 10px }',
})
export default class Ouvrir {
  protected readonly nav = inject(NavController);
  protected readonly session = inject(Session);
  private readonly confirmation = inject(Confirmation);
  protected readonly choix = signal('');
  protected readonly choisi = computed<Coffre | undefined>(() => this.session.coffres().find((c) => c.id === this.choix()) ?? this.session.coffres()[0]);
  protected readonly autre = signal(false);
  protected readonly phrase = signal('');
  protected readonly erreur = signal('');
  protected readonly attente = signal(false);

  ionViewWillEnter(): void { this.autre.set(false); }

  protected async ouvrir(): Promise<void> {
    if (!this.phrase() || this.attente()) return;
    this.attente.set(true);
    try {
      this.nav.navigateRoot(await this.session.ouvrir(this.choisi()!, nettoyer(this.phrase())));
    } catch (e) {
      this.erreur.set(expliquer(e, 'Phrase incorrecte.', {
        DESACTIVE: 'Cet espace a été fermé par l’administrateur.',
        ESPACE_INCONNU: 'Cet espace n’existe plus. Demandez un nouveau code à l’administrateur.',
        CLE_DIFFERENTE: 'Par sécurité, cet espace est bloqué. Voyez l’administrateur en personne.',
      }));
    }
    this.phrase.set('');
    this.attente.set(false);
  }

  protected async retirer(): Promise<void> {
    const c = this.choisi()!;
    if (await this.confirmation.demander(`Retirer l’espace « ${c.nom} » ?`, 'Sans votre code de secours, vous ne pourrez plus l’ouvrir.', 'Retirer', 'Garder', true)) this.session.oublier(c.id);
  }
}
