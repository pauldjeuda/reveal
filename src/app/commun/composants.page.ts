import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RvAlerte } from '../composants/rv-alerte';
import { RvBandeauDemo } from '../composants/rv-bandeau-demo';
import { RvBouton } from '../composants/rv-bouton';
import { RvBulle } from '../composants/rv-bulle';
import { RvCarteReferent } from '../composants/rv-carte-referent';
import { RvChamp } from '../composants/rv-champ';
import { RvCodeAffiche } from '../composants/rv-code-affiche';
import { RvCodeSaisie } from '../composants/rv-code-saisie';
import { RvComposeur } from '../composants/rv-composeur';
import { RvConseil } from '../composants/rv-conseil';
import { RvEntete } from '../composants/rv-entete';
import { RvEtat } from '../composants/rv-etat';
import { RvEtiquette } from '../composants/rv-etiquette';
import { RvFenetre } from '../composants/rv-fenetre';
import { RvIcone, NomIcone } from '../composants/rv-icone';
import { RvLecteurSon } from '../composants/rv-lecteur-son';
import { RvLogo } from '../composants/rv-logo';
import { RvPanneau } from '../composants/rv-panneau';
import { RvPiece } from '../composants/rv-piece';
import { ToastService } from '../composants/rv-toast';
import { Message } from '../coeur/modeles/message';
import { PieceJointe } from '../coeur/modeles/piece-jointe';
import { genererCode } from '../coeur/utilitaires/code';
import { NavService } from '../coeur/utilitaires/nav.service';

const maintenant = new Date();
const msg = (id: string, sens: Message['sens'], texte: string, etat: Message['etat'] = 'envoye', pieces: PieceJointe[] = []): Message =>
  ({ id, sens, numero: 1, texte, le: maintenant, etat, pieces, lu: true });

/** Page de développement : tous les composants, en clair et en sombre. */
@Component({
  selector: 'rv-composants-page',
  imports: [RvAlerte, RvBandeauDemo, RvBouton, RvBulle, RvCarteReferent, RvChamp, RvCodeAffiche, RvCodeSaisie, RvComposeur, RvConseil, RvEntete, RvEtat,
    RvEtiquette, RvFenetre, RvIcone, RvLecteurSon, RvLogo, RvPanneau, RvPiece],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <div class="ecran">
    <rv-entete [progression]="3" />
    <div class="corps" id="vitrine">
      <h1 class="t-ecran">Composants</h1>
      <div class="ligne"><rv-bouton variante="doux" [action]="basculerTheme">Thème : {{ sombre() ? 'sombre' : 'clair' }}</rv-bouton></div>

      <h2 class="t-fenetre">Logo</h2>
      <div class="ligne logos"><rv-logo [taille]="72" /><rv-logo [taille]="72" animation="ouverture" /><rv-logo [taille]="72" etat="ferme" /><rv-logo [taille]="72" etat="envoye" /><rv-logo [taille]="96" animation="flottante" /></div>

      <h2 class="t-fenetre">Boutons</h2>
      <rv-bouton>Principal</rv-bouton>
      <rv-bouton variante="doux">Doux</rv-bouton>
      <rv-bouton variante="danger">Effacer</rv-bouton>
      <rv-bouton variante="contour">Révéler mon identité</rv-bouton>
      <rv-bouton variante="lien">Lien</rv-bouton>
      <rv-bouton [desactive]="true">Écrivez au moins 10 caractères</rv-bouton>
      <rv-bouton [enCours]="true" libelleEnCours="Envoi…">Envoyer</rv-bouton>
      <rv-bouton [action]="lent" libelleEnCours="Ouverture…">Action lente (1 s)</rv-bouton>

      <h2 class="t-fenetre">Champs</h2>
      <rv-champ libelle="Phrase secrète" type="password" [(valeur)]="phrase" aide="Cette phrase protège tous vos dossiers." />
      <rv-champ libelle="Avec erreur" [(valeur)]="vide" erreur="Les deux phrases sont différentes." />
      <rv-champ libelle="Récit" [lignes]="3" [(valeur)]="recit" placeholder="Décrivez les faits, le lieu et la période." />

      <h2 class="t-fenetre">Encarts</h2>
      <rv-conseil>Choisissez la personne en qui vous avez confiance.</rv-conseil>
      <rv-alerte type="erreur">Un message a été modifié pendant son transport. Il n’est pas affiché.</rv-alerte>
      <rv-alerte type="info" icone="horsligne">Hors connexion. Nouvel essai automatique.</rv-alerte>
      <rv-bandeau-demo />

      <h2 class="t-fenetre">Codes</h2>
      <rv-code-affiche [code]="code" format="court" />
      <rv-code-saisie [(valeur)]="saisie" format="court" />
      <rv-code-saisie [valeur]="'K7Q2MY'" format="court" [erreur]="true" />
      <rv-code-affiche [code]="codeLong" format="long" />
      <rv-code-saisie [(valeur)]="saisieLongue" format="long" />

      <h2 class="t-fenetre">Cartes et étiquettes</h2>
      <rv-carte-referent nom="[Nom du titulaire]" role="Référent titulaire" fonction="[Fonction]" [selectionne]="true" />
      <rv-carte-referent nom="[Nom du suppléant]" role="Référent suppléant" fonction="[Fonction]" />
      <div class="ligne"><rv-etiquette statut="nouveau" /><rv-etiquette statut="en_cours" /><rv-etiquette statut="clos" /></div>

      <h2 class="t-fenetre">Messages</h2>
      <rv-bulle [message]="m1" /><rv-bulle [message]="m2" /><rv-bulle [message]="m3" /><rv-bulle [message]="m4" /><rv-bulle [message]="m5" /><rv-bulle [message]="m6" />
      <rv-lecteur-son [piece]="son" />
      <rv-piece [piece]="son" /><rv-piece [piece]="photo" />
      <rv-composeur [(valeur)]="saisieMsg" [peutEnvoyer]="saisieMsg().length > 0" />

      <h2 class="t-fenetre">États, fenêtre, panneau</h2>
      <rv-etat icone="horsligne" titre="Pas de connexion." texte="Vérifiez votre connexion, puis réessayez."><rv-bouton variante="doux">Réessayer</rv-bouton></rv-etat>
      <div class="ligne"><rv-bouton variante="doux" [action]="ouvrirFenetre">Fenêtre</rv-bouton><rv-bouton variante="doux" [action]="ouvrirPanneau">Panneau</rv-bouton><rv-bouton variante="doux" [action]="montrerToast">Toast</rv-bouton></div>
      <div class="ligne icones">@for (n of icones; track n) { <rv-icone [nom]="n" /> }</div>
    </div>
  </div>
  <rv-fenetre [ouvert]="fenetre()" (fermer)="fenetre.set(false)">
    <span titre>Quitter sans envoyer ?</span>
    <p>Votre texte n’est enregistré nulle part. Il sera perdu.</p>
    <div actions><rv-bouton (click)="fenetre.set(false)">Continuer à écrire</rv-bouton><rv-bouton variante="doux" (click)="fenetre.set(false)">Quitter et perdre le texte</rv-bouton></div>
  </rv-fenetre>
  <rv-panneau [ouvert]="panneau()" (fermer)="panneau.set(false)">
    <span titre>Joindre un fichier</span>
    <rv-bouton variante="doux" (click)="panneau.set(false)">Prendre une photo</rv-bouton>
    <rv-bouton variante="lien" (click)="panneau.set(false)">Annuler</rv-bouton>
  </rv-panneau>`,
  styles: `.icones, .logos { flex-wrap: wrap; } .icones { color: var(--r-titre); }`,
})
export class ComposantsPage {
  private readonly nav = inject(NavService);
  private readonly toast = inject(ToastService);
  protected readonly sombre = signal(false);
  protected readonly phrase = signal('le fleuve coule');
  protected readonly vide = signal('');
  protected readonly recit = signal('');
  protected readonly code = genererCode('court');
  protected readonly codeLong = genererCode('long');
  protected readonly saisie = signal('');
  protected readonly saisieLongue = signal('');
  protected readonly saisieMsg = signal('');
  protected readonly fenetre = signal(false);
  protected readonly panneau = signal(false);
  protected readonly son: PieceJointe = { id: 's', type: 'son', octets: 80000, dureeS: 42 };
  protected readonly photo: PieceJointe = { id: 'p', type: 'photo', octets: 1_400_000 };
  protected readonly m1 = msg('1', 'etudiant', 'Depuis la rentrée, une personne de mon groupe publie des photos de moi avec des moqueries.');
  protected readonly m2 = msg('2', 'referent', 'Merci de m’avoir écrit. Vous n’avez pas à me dire votre nom. Êtes-vous en sécurité aujourd’hui ?');
  protected readonly m3 = msg('3', 'etudiant', 'Oui. Mais je ne vais plus aux travaux dirigés.', 'envoi');
  protected readonly m4 = msg('4', 'etudiant', 'Oui. Mais je ne vais plus aux travaux dirigés.', 'echec');
  protected readonly m5 = msg('5', 'referent', 'altéré', 'altere');
  protected readonly m6 = msg('6', 'etudiant', 'Voici un son.', 'envoye', [{ id: 's', type: 'son', octets: 1, dureeS: 42 }]);
  protected readonly icones: NomIcone[] = ['retour', 'trombone', 'micro', 'camera', 'image', 'video', 'envoyer', 'lecture', 'pause', 'alerte', 'horsligne', 'coche', 'reglages', 'cadenas', 'info', 'fermer', 'boite', 'telephone', 'qr'];

  protected readonly basculerTheme = (): void => {
    this.sombre.update((v) => !v);
    document.documentElement.toggleAttribute('data-theme-sombre', this.sombre());
    document.documentElement.setAttribute('data-theme', this.sombre() ? 'sombre' : 'clair');
  };
  protected readonly lent = (): Promise<void> => new Promise((r) => setTimeout(r, 1000));
  protected readonly ouvrirFenetre = (): void => this.fenetre.set(true);
  protected readonly ouvrirPanneau = (): void => this.panneau.set(true);
  protected readonly montrerToast = (): void => this.toast.montrer('Fichier retiré.', { libelle: 'Annuler', faire: () => undefined });
  constructor() { this.nav.urlCourante.set('/composants'); }
}
