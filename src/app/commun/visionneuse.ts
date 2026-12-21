import { ChangeDetectionStrategy, Component, computed, effect, input, signal } from '@angular/core';
import { PieceJointe } from '../coeur/modeles/piece-jointe';
import { TextePipe } from '../coeur/utilitaires/textes';
import { RvIcone } from '../composants/rv-icone';
import { SurcoucheBase } from '../composants/surcouche';

/** Aperçu plein écran d'une photo ou d'une vidéo, lue depuis la mémoire : pas d'enregistrement dans la galerie, pas de partage. */
@Component({
  selector: 'rv-visionneuse',
  imports: [RvIcone, TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  @if (ouvert() && url()) {
    <div class="plein" role="dialog" aria-modal="true" [attr.aria-labelledby]="idTitre">
      <h2 class="sr-only" [id]="idTitre" data-titre tabindex="-1">{{ (piece()?.type === 'video' ? 'ref.videoJointe' : 'ref.photoJointe') | t }}</h2>
      <button type="button" class="fermer pressable" [attr.aria-label]="'commun.fermer' | t" (click)="fermer.emit()"><rv-icone nom="fermer" /></button>
      @if (piece()?.type === 'video') { <video [src]="url()" controls playsinline controlsList="nodownload noplaybackrate" disablepictureinpicture></video> }
      @else { <img [src]="url()" alt="" draggable="false" /> }
    </div>
  }`,
  styles: `
  .plein { position: absolute; inset: 0; z-index: 70; background: #000; display: flex; align-items: center; justify-content: center; animation: voile var(--r-duree-courte) ease-out; }
  img, video { max-width: 100%; max-height: 100%; object-fit: contain; }
  .fermer { position: absolute; top: calc(12px + env(safe-area-inset-top)); right: 12px; width: 48px; height: 48px; border-radius: 24px; border: 0; background: rgba(0,0,0,.55); color: #fff; display: flex; align-items: center; justify-content: center; cursor: pointer; z-index: 1; }
  @keyframes voile { from { opacity: 0; } }
  `,
})
export class RvVisionneuse extends SurcoucheBase {
  readonly piece = input<PieceJointe | null>(null);
  protected readonly url = signal<string | null>(null);
  protected readonly present = computed(() => !!this.piece()?.blob);
  private courante: string | null = null;

  constructor() {
    super();
    effect(() => {
      const b = this.ouvert() ? this.piece()?.blob : undefined;
      if (this.courante) { URL.revokeObjectURL(this.courante); this.courante = null; }
      if (b) { this.courante = URL.createObjectURL(b); }
      this.url.set(this.courante);
    });
  }
}
