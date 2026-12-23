import { Component, computed, inject, input, signal } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { NavController } from '@ionic/angular/nav-controller';
import { Administration } from '../coeur/administration';
import { Crypto } from '../coeur/crypto';
import { deBase64 } from '../coeur/constantes';
import { expliquer } from '../coeur/textes';
import { Ecran } from '../commun/ecran';
import { Scanner } from '../commun/scanner';

/** L'administrateur vérifie en personne que la clé reçue par le serveur est bien celle du téléphone du référent. */
@Component({
  selector: 'rv-confirmer',
  imports: [Ecran, Scanner, IonButton],
  template: `
    <rv-ecran action="verrouiller">
      <h1>Confirmer {{ referent()?.nom }}</h1>
      @if (fait()) {
        <p class="note calme" role="status"><strong>C’est confirmé.</strong> {{ referent()?.nom }} peut maintenant recevoir et lire des messages.</p>
      } @else if (alerte()) {
        <p class="note alerte" role="alert"><strong>Ne confirmez pas.</strong> Ce code n’est pas celui de l’espace activé. Revenez en arrière et créez un nouveau code d’activation. Si cela recommence, prévenez le responsable de Reveal.</p>
      } @else if (chiffres()) {
        <p class="doux">Demandez à {{ referent()?.nom }} de vous dicter ses 30 chiffres.</p>
        <label>Les 30 chiffres
          <textarea class="champ mono" rows="3" inputmode="numeric" autocomplete="off" [value]="affiche()" (input)="saisir($event)"></textarea>
        </label>
        @if (groupeFaux(); as g) { <p class="note alerte" role="alert">Le groupe n° {{ g }} est différent. Faites-le répéter.</p> }
        <button class="lien" (click)="chiffres.set(false)">Revenir au scan</button>
      } @else {
        <p class="doux">Visez le code affiché sur son téléphone.</p>
        <rv-scanner (lu)="lire($event)" />
        @if (erreur()) { <p class="note alerte" role="alert">{{ erreur() }}</p> }
      }
      @if (chiffres() && erreur()) { <p class="note alerte" role="alert">{{ erreur() }}</p> }
      <ion-button pied expand="block" [class.second]="etape() === 'scan'" [disabled]="etape() === 'chiffres' && (saisie() !== attendus() || attente())" (click)="suivant()">{{ libelle() }}</ion-button>
    </rv-ecran>
  `,
  styles: 'textarea.champ { flex: none }',
})
export default class ConfirmerReferent {
  readonly id = input.required<string>();
  private readonly nav = inject(NavController);
  private readonly admin = inject(Administration);
  private readonly crypto = inject(Crypto);

  protected readonly referent = computed(() => this.admin.liste()?.etablissements.flatMap((e) => e.campus).flatMap((c) => c.referents).find((r) => r.id === this.id()));
  /** Clé reçue par le serveur : elle n'est acceptée que si le téléphone du référent montre la même. */
  protected readonly cle = computed(() => this.admin.suivi().get(this.id())?.cle ?? null);
  protected readonly attendus = signal('');
  protected readonly saisie = signal('');
  protected readonly affiche = computed(() => this.saisie().match(/.{1,5}/g)?.join(' ') ?? '');
  protected readonly groupeFaux = computed(() => {
    for (let i = 0; i < 6; i++) {
      const g = this.saisie().slice(i * 5, i * 5 + 5);
      if (g.length === 5 && g !== this.attendus().slice(i * 5, i * 5 + 5)) return i + 1;
    }
    return 0;
  });
  protected readonly chiffres = signal(false);
  protected readonly erreur = signal('');
  protected readonly alerte = signal(false);
  protected readonly attente = signal(false);
  protected readonly fait = signal(false);
  protected readonly etape = computed(() => (this.fait() || this.alerte() ? 'fin' : this.chiffres() ? 'chiffres' : 'scan'));
  protected readonly libelle = computed(() => ({ fin: this.fait() ? 'Terminer' : 'Revenir', chiffres: this.attente() ? 'Confirmation…' : 'Confirmer', scan: 'Saisir des chiffres à la place' })[this.etape()]);

  ngOnInit(): void {
    const cle = this.cle();
    if (cle) this.crypto.appel('empreinte', deBase64(cle)).then((c) => this.attendus.set(c.replaceAll(' ', '')));
  }

  protected suivant(): void {
    if (this.etape() === 'fin') this.nav.pop();
    else if (this.etape() === 'scan') this.chiffres.set(true);
    else this.confirmer(this.cle()!);
  }

  protected saisir(e: Event): void {
    const champ = e.target as HTMLTextAreaElement;
    this.saisie.set(champ.value.replace(/\D/g, '').slice(0, 30));
    champ.value = this.affiche();
  }

  protected lire(texte: string): void {
    if (this.attente() || this.fait() || this.alerte()) return;
    const [marque, id, cle] = texte.split('|');
    if (marque !== 'REVEAL1') this.erreur.set('Ce n’est pas un code Reveal.');
    else if (id !== this.id()) this.erreur.set('Ce code est celui d’une autre personne.');
    else if (cle !== this.cle()) this.alerte.set(true);
    else this.confirmer(cle);
  }

  protected async confirmer(cle: string): Promise<void> {
    this.attente.set(true);
    this.erreur.set('');
    try {
      await this.admin.modifierReferent(this.id(), (r) => ({ ...r, cle }));
      this.fait.set(true);
    } catch (e) {
      this.erreur.set(expliquer(e, 'La confirmation n’a pas abouti. Réessayez.', { CONFLIT: 'La liste a changé entre-temps. Réessayez.' }));
    }
    this.attente.set(false);
  }
}
