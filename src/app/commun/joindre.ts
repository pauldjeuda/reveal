import { ChangeDetectionStrategy, Component, ElementRef, inject, input, output, viewChild } from '@angular/core';
import { JointService, CibleJoint } from '../coeur/etat/joint.service';
import { NavService } from '../coeur/utilitaires/nav.service';
import { TextePipe } from '../coeur/utilitaires/textes';
import { RvBouton } from '../composants/rv-bouton';
import { RvIcone, NomIcone } from '../composants/rv-icone';
import { RvPanneau } from '../composants/rv-panneau';

/** F2 : panneau « Joindre un fichier ». Revient à l'écran d'origine, avec le fichier ajouté. */
@Component({
  selector: 'rv-joindre',
  imports: [RvBouton, RvIcone, RvPanneau, TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <rv-panneau [ouvert]="ouvert()" (fermer)="fermer.emit()">
    <span titre>{{ 'joindre.titre' | t }}</span>
    <p class="texte-doux">{{ 'joindre.intro' | t }}</p>
    @for (o of options; track o.cle) {
      <button type="button" class="option pressable" (click)="choisir(o.cle)">
        <span class="ico"><rv-icone [nom]="o.icone" [taille]="26" /></span>
        <span class="txt"><span class="nom">{{ 'joindre.' + o.cle | t }}</span><span class="aide">{{ 'joindre.' + o.cle + 'Aide' | t }}</span></span>
      </button>
    }
    <rv-bouton variante="lien" (click)="fermer.emit()">{{ 'commun.annuler' | t }}</rv-bouton>
  </rv-panneau>
  <input #photo type="file" accept="image/*" capture="environment" class="sr-only" tabindex="-1" aria-hidden="true" (change)="fichier($event)" />
  <input #galerie type="file" accept="image/*" class="sr-only" tabindex="-1" aria-hidden="true" (change)="fichier($event)" />`,
  styles: `
  .option { display: flex; align-items: center; gap: 16px; width: 100%; text-align: left; background: var(--r-doux); border: 0; border-radius: var(--r-rayon-champ); padding: 14px 16px; min-height: 64px; cursor: pointer; color: var(--r-titre); }
  .ico { color: var(--r-titre); } .txt { display: flex; flex-direction: column; } .nom { font-weight: 700; } .aide { font-size: .9375rem; color: var(--r-texte-doux); }
  `,
})
export class RvJoindre {
  private readonly joint = inject(JointService);
  private readonly nav = inject(NavService);
  readonly ouvert = input(false);
  readonly cible = input<CibleJoint>('recit');
  /** Écran où revenir une fois le fichier ajouté. */
  readonly urlRetour = input.required<string>();
  readonly fermer = output<void>();
  private readonly photo = viewChild.required<ElementRef<HTMLInputElement>>('photo');
  private readonly galerie = viewChild.required<ElementRef<HTMLInputElement>>('galerie');
  protected readonly options: Array<{ cle: 'photo' | 'choisir' | 'son' | 'video'; icone: NomIcone }> = [
    { cle: 'photo', icone: 'camera' }, { cle: 'choisir', icone: 'image' }, { cle: 'son', icone: 'micro' }, { cle: 'video', icone: 'video' },
  ];

  protected choisir(cle: 'photo' | 'choisir' | 'son' | 'video'): void {
    this.joint.demarrer(this.cible(), this.urlRetour());
    if (cle === 'photo' || cle === 'choisir') this.fermer.emit();
    if (cle === 'photo') this.photo().nativeElement.click();
    else if (cle === 'choisir') this.galerie().nativeElement.click();
    else this.nav.aller(cle === 'son' ? this.joint.routeSon() : `${this.joint.routeSon()}?type=video`);
  }

  protected fichier(e: Event): void {
    const cible = e.target as HTMLInputElement;
    const f = cible.files?.[0];
    cible.value = '';
    if (!f) return;
    this.joint.demarrer(this.cible(), this.urlRetour());
    this.joint.source.set(f);
    this.nav.aller(this.joint.routeApercu());
  }
}
