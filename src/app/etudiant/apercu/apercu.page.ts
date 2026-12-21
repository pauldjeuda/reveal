import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, OnInit, inject, signal, viewChild } from '@angular/core';
import { RvAlerte } from '../../composants/rv-alerte';
import { RvBouton } from '../../composants/rv-bouton';
import { RvEntete } from '../../composants/rv-entete';
import { JointService } from '../../coeur/etat/joint.service';
import { FichierIllisible, FichierTropLourd } from '../../coeur/services/erreurs';
import { PiecesJointesService } from '../../coeur/services/pieces-jointes.service';
import { NavService } from '../../coeur/utilitaires/nav.service';
import { TextePipe, t } from '../../coeur/utilitaires/textes';

/** E5b : aperçu avant ajout. Le réencodage en JPEG retire position, date et modèle. */
@Component({
  selector: 'rv-apercu',
  imports: [RvAlerte, RvBouton, RvEntete, TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <div class="ecran" [class]="entree">
    <rv-entete action="aucune" />
    <div class="corps">
      <h1 class="t-ecran">{{ 'apercu.question' | t }}</h1>
      <div class="cadre">@if (url()) { <img [src]="url()" alt="" draggable="false" /> }</div>
      <p class="texte-doux">{{ 'apercu.texte' | t }}</p>
      @if (erreur()) { <rv-alerte>{{ erreur() }}</rv-alerte> }
    </div>
    <div class="pied">
      <rv-bouton [action]="ajouter" [libelleEnCours]="'commun.preparation' | t">{{ 'apercu.ajouter' | t }}</rv-bouton>
      <rv-bouton variante="doux" [action]="autre">{{ 'apercu.autre' | t }}</rv-bouton>
    </div>
    <input #fichier type="file" accept="image/*" class="sr-only" tabindex="-1" aria-hidden="true" (change)="choisi($event)" />
  </div>`,
  styles: `.cadre { flex: 1; min-height: 160px; border-radius: 24px; overflow: hidden; background: var(--r-doux); display: flex; align-items: center; justify-content: center; } img { max-width: 100%; max-height: 100%; object-fit: contain; border-radius: 24px; }`,
})
export class ApercuPage implements OnInit {
  private readonly nav = inject(NavService);
  private readonly joint = inject(JointService);
  private readonly pieces = inject(PiecesJointesService);
  protected readonly entree = this.nav.classeEntree();
  protected readonly url = signal<string | null>(null);
  protected readonly erreur = signal('');
  private readonly fichier = viewChild.required<ElementRef<HTMLInputElement>>('fichier');

  constructor() {
    this.nav.surRetour(() => this.joint.retourner(), inject(DestroyRef)); // Rien n'est ajouté.
    inject(DestroyRef).onDestroy(() => { if (this.url()) URL.revokeObjectURL(this.url()!); });
  }

  ngOnInit(): void {
    const s = this.joint.source();
    if (!s) { this.joint.retourner(); return; }
    this.afficher(s);
  }

  private afficher(b: Blob): void {
    if (this.url()) URL.revokeObjectURL(this.url()!);
    this.url.set(URL.createObjectURL(b));
    this.erreur.set('');
  }

  protected readonly ajouter = async (): Promise<void> => {
    const s = this.joint.source();
    if (!s) return;
    try {
      const piece = await this.pieces.preparerPhoto(s);
      this.joint.ajouter(piece);
      await this.joint.retourner();
    } catch (e) {
      this.erreur.set(e instanceof FichierTropLourd ? t('apercu.lourde') : e instanceof FichierIllisible ? t('apercu.illisible') : t('erreurs.inattendue'));
    }
  };

  protected readonly autre = async (): Promise<void> => { this.fichier().nativeElement.click(); };
  protected choisi(e: Event): void {
    const c = e.target as HTMLInputElement;
    const f = c.files?.[0];
    c.value = '';
    if (f) { this.joint.source.set(f); this.afficher(f); }
  }
}
