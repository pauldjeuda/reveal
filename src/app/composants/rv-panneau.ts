import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { SurcoucheBase } from './surcouche';

/** Panneau qui monte du bas et se ferme en glissant vers le bas. */
@Component({
  selector: 'rv-panneau',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  @if (ouvert()) {
    <div class="voile" (click)="fermer.emit()">
      <div class="panneau" role="dialog" aria-modal="true" [attr.aria-labelledby]="idTitre" (click)="$event.stopPropagation()"
           [style.transform]="decalage() ? 'translateY(' + decalage() + 'px)' : null" [class.glisse]="glisse()">
        <div class="poignee" (touchstart)="debut($event)" (touchmove)="bouge($event)" (touchend)="fin()"><span></span></div>
        <h2 class="t-fenetre" [id]="idTitre" data-titre tabindex="-1"><ng-content select="[titre]" /></h2>
        <div class="contenu"><ng-content /></div>
      </div>
    </div>
  }`,
  styles: `
  .voile { position: absolute; inset: 0; z-index: 50; background: var(--r-voile); display: flex; align-items: flex-end; animation: voile var(--r-duree-courte) ease-out; }
  .panneau { width: 100%; max-height: 90%; overflow-y: auto; background: var(--r-surface); color: var(--r-texte); border-radius: var(--r-rayon-fenetre) var(--r-rayon-fenetre) 0 0; padding: 0 24px calc(24px + env(safe-area-inset-bottom)); display: flex; flex-direction: column; gap: 12px; animation: monte var(--r-duree-panneau) var(--r-courbe); }
  .panneau.glisse { transition: transform 150ms ease-out; }
  .poignee { display: flex; justify-content: center; padding: 14px 0 6px; touch-action: none; }
  .poignee span { width: 44px; height: 5px; border-radius: 3px; background: var(--r-bord); }
  h2 { outline: none; }
  .contenu { display: flex; flex-direction: column; gap: 12px; }
  @keyframes voile { from { opacity: 0; } }
  @keyframes monte { from { transform: translateY(100%); } }
  `,
})
export class RvPanneau extends SurcoucheBase {
  protected readonly decalage = signal(0);
  protected readonly glisse = signal(false);
  private y0 = 0;
  protected debut(e: TouchEvent): void { this.y0 = e.touches[0].clientY; this.glisse.set(false); }
  protected bouge(e: TouchEvent): void { this.decalage.set(Math.max(0, e.touches[0].clientY - this.y0)); }
  protected fin(): void {
    if (this.decalage() > 80) this.fermer.emit();
    this.glisse.set(true);
    this.decalage.set(0);
  }
}
