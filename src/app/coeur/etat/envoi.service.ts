import { Injectable, inject, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { ROUTES } from '../../config/routes';
import { CoffreLocal } from '../services/coffre-local';
import { DossiersService } from '../services/dossiers.service';
import { HorsConnexion, TropDeDemandes } from '../services/erreurs';
import { NavService } from '../utilitaires/nav.service';
import { BrouillonStore } from './brouillon.store';
import { JointService } from './joint.service';

export type EtatEnvoi = 'repos' | 'envoi' | 'confirme' | 'echec';
export type CauseEchec = 'reseau' | 'trop' | 'panne';

/**
 * Envoi du signalement. Il vit en dehors de l'écran : « Urgence » ne l'interrompt pas,
 * et le texte reste en mémoire en cas d'échec. Le même identifiant d'envoi est réutilisé :
 * un nouvel essai ne crée jamais deux dossiers.
 */
@Injectable({ providedIn: 'root' })
export class EnvoiService {
  private readonly dossiers = inject(DossiersService);
  private readonly brouillon = inject(BrouillonStore);
  private readonly coffre = inject(CoffreLocal);
  private readonly joint = inject(JointService);
  private readonly nav = inject(NavService);
  readonly etat = signal<EtatEnvoi>('repos');
  readonly progression = signal(0);
  readonly cause = signal<CauseEchec>('panne');
  private abonnement?: Subscription;
  private finalisation: Promise<void> = Promise.resolve();

  lancer(): void {
    if (this.etat() === 'envoi') return;
    this.etat.set('envoi');
    this.progression.set(0);
    this.abonnement?.unsubscribe();
    this.abonnement = this.dossiers.deposer(this.brouillon.instantane()).subscribe({
      next: (p) => this.progression.set(p),
      error: (e: unknown) => {
        this.cause.set(e instanceof HorsConnexion ? 'reseau' : e instanceof TropDeDemandes ? 'trop' : 'panne');
        this.etat.set('echec');
      },
      complete: () => {
        this.etat.set('confirme');
        this.finalisation = this.garderAccesSiDemande();
      },
    });
  }

  private async garderAccesSiDemande(): Promise<void> {
    const code = this.brouillon.code();
    if (!this.brouillon.garderAcces() || !code) return;
    try {
      const d = await this.dossiers.ouvrir(code);
      this.coffre.garder({ dossierId: d.id, code }); // Le nouvel accès remplace l'ancien.
    } catch { /* L'étudiant a son code : il pourra reprendre à la main. */ }
  }

  /** « Terminer » : vide le brouillon et les clés en mémoire, puis accueil (ou accueil à accès gardé). */
  async terminer(): Promise<void> {
    await this.finalisation;
    this.brouillon.vider();
    this.joint.vider();
    this.etat.set('repos');
    this.progression.set(0);
    await this.nav.aller(ROUTES.accueil, 'arriere'); // E2, ou E2b si l'accès est gardé : la page d'accueil choisit
  }

  annuler(): void {
    this.abonnement?.unsubscribe();
    this.etat.set('repos');
  }

  reinitialiser(): void {
    this.annuler();
    this.progression.set(0);
  }
}
