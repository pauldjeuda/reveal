import { Injectable, inject, signal } from '@angular/core';
import { ROUTES } from '../../config/routes';
import { CoffreLocal } from '../services/coffre-local';
import { NavService } from '../utilitaires/nav.service';
import { BrouillonStore } from './brouillon.store';
import { EnvoiService } from './envoi.service';
import { JointService } from './joint.service';
import { ReglagesPersistants } from './reglages-persistants';
import { SessionEtudiantStore } from './session-etudiant.store';
import { SessionReferentStore } from './session-referent.store';

/** F4 : vide les stores, le stockage, le cache et les objets Blob. Puis retour à Bienvenue comme au premier lancement. */
@Injectable({ providedIn: 'root' })
export class EffacementService {
  private readonly coffre = inject(CoffreLocal);
  private readonly brouillon = inject(BrouillonStore);
  private readonly etudiant = inject(SessionEtudiantStore);
  private readonly referent = inject(SessionReferentStore);
  private readonly persistant = inject(ReglagesPersistants);
  private readonly joint = inject(JointService);
  private readonly envoi = inject(EnvoiService);
  private readonly nav = inject(NavService);
  /** Vrai pendant l'animation : l'écran se vide vers le blanc. */
  readonly enCours = signal(false);

  async effacer(dureeMs = 500): Promise<void> {
    this.enCours.set(true);
    await new Promise((r) => setTimeout(r, dureeMs));
    this.coffre.effacer();
    this.envoi.reinitialiser();
    this.brouillon.vider();
    this.joint.vider();
    this.etudiant.toutOublier();
    this.referent.toutOublier();
    this.nav.oublier();
    await this.persistant.toutEffacer();
    await this.nav.aller(ROUTES.bienvenue, 'arriere');
    this.enCours.set(false);
  }
}
