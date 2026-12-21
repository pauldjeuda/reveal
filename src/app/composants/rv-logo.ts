import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { TextePipe } from '../coeur/utilitaires/textes';
import { VisibiliteService } from '../coeur/utilitaires/visibilite';

let compteur = 0;
const OMBRE = 'M30 14H66A20 20 0 0 1 86 34V52A20 20 0 0 1 66 72H46L28 87V72A20 20 0 0 1 10 52V34A20 20 0 0 1 30 14Z';
const DECALAGES = [[-3.85, 5.25], [-3.3, 4.5], [-2.75, 3.75], [-2.2, 3], [-1.65, 2.25], [-1.1, 1.5], [-0.55, 0.75]];

/**
 * Logo 3D. Le SVG est dans le gabarit pour animer le coin (.coin, axe de pliage de (58, 14) à (86, 42)).
 * Les dégradés ont un identifiant unique par instance.
 */
@Component({
  selector: 'rv-logo',
  imports: [TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <span class="boite" [class.flotte]="animation() === 'flottante' || animation() === 'ouverture-flottante'" [class.pause]="!vis.visible()"
        [style.width.px]="taille()" [style.height.px]="taille()">
    <svg [attr.width]="taille()" [attr.height]="taille()" viewBox="0 0 96 96" role="img" [attr.aria-label]="'commun.logo' | t"
         style="overflow:visible">
      <defs>
        <linearGradient [attr.id]="id + 'b'" x1=".12" y1="0" x2=".78" y2="1"><stop offset="0" stop-color="#2F8794"/><stop offset=".48" stop-color="#12606B"/><stop offset="1" stop-color="#0B3F47"/></linearGradient>
        <linearGradient [attr.id]="id + 'l'" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#EE8E4C"/><stop offset="1" stop-color="#FFD2A6"/></linearGradient>
        <linearGradient [attr.id]="id + 'f'" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0B4149"/><stop offset=".38" stop-color="#8CC2BF"/><stop offset="1" stop-color="#D9ECEA"/></linearGradient>
        <radialGradient [attr.id]="id + 'h'"><stop offset="0" stop-color="#fff" stop-opacity=".8"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      </defs>
      <g transform="rotate(-8 48 50)">
        @for (d of decalages; track $index) { <path fill="#072C32" [attr.d]="ombre" [attr.transform]="'translate(' + d[0] + ' ' + d[1] + ')'"/> }
        <!-- Lumière abricot, visible tant que le coin est soulevé -->
        <path class="ouvert" [class.cache]="ferme()" [attr.fill]="'url(#' + id + 'l)'" [attr.d]="ombre"/>
        <path class="ouvert" [class.cache]="ferme()" [attr.fill]="'url(#' + id + 'b)'" d="M30 14H58L86 42V52A20 20 0 0 1 66 72H46L28 87V72A20 20 0 0 1 10 52V34A20 20 0 0 1 30 14Z"/>
        <path class="ouvert" [class.cache]="ferme()" fill="#04191D" opacity=".26" d="M56 16V26A20 20 0 0 0 76 46H85Z"/>
        <!-- Corps fermé -->
        <path class="clos" [class.visible]="ferme()" [attr.fill]="'url(#' + id + 'b)'" [attr.d]="ombre"/>
        <path class="coin" [class.ouverture]="animation() === 'ouverture' || animation() === 'ouverture-flottante'" [class.rabat]="ferme()"
              [attr.fill]="'url(#' + id + 'f)'" d="M58 14V22A20 20 0 0 0 78 42H86Z"/>
        <ellipse cx="30" cy="27" rx="15" ry="8" [attr.fill]="'url(#' + id + 'h)'" transform="rotate(-24 30 27)"/>
        <path d="M16 50C17 60 22 65 31 66" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2.4" stroke-linecap="round"/>
        @if (etat() === 'envoye') { <path class="coche" d="M35 44l9 9 18-19" fill="none" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/> }
      </g>
    </svg>
  </span>`,
  styles: `
  :host { display: inline-flex; flex-shrink: 0; perspective: 600px; }
  .boite { display: inline-flex; }
  .flotte { animation: flotte 5s ease-in-out infinite; }
  .pause, .pause * { animation-play-state: paused !important; }
  @keyframes flotte { 0%,100% { transform: translateY(0) rotateY(-6deg); } 50% { transform: translateY(-8px) rotateY(6deg); } }
  .coin { transform-origin: 72px 28px; }
  .coin.ouverture { animation: ouvre var(--r-duree-logo) var(--r-courbe) 250ms backwards; }
  @keyframes ouvre { from { transform: rotate(45deg) scaleY(-1) rotate(-45deg); } to { transform: none; } }
  .coin.rabat { animation: rabat 450ms var(--r-courbe) forwards; }
  @keyframes rabat { from { transform: none; } to { transform: rotate(45deg) scaleY(-1) rotate(-45deg); opacity: 0; } }
  .ouvert { transition: opacity 200ms ease-out 350ms; } .ouvert.cache { opacity: 0; }
  .clos { opacity: 0; transition: opacity 200ms ease-out 350ms; } .clos.visible { opacity: 1; }
  .coche { animation: coche 300ms ease-out 500ms backwards; } @keyframes coche { from { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .coin.rabat { opacity: 0; transform: none; } .ouvert, .clos { transition: none; } }
  `,
})
export class RvLogo {
  protected readonly vis = inject(VisibiliteService);
  readonly taille = input(72);
  readonly etat = input<'ouvert' | 'ferme' | 'envoye'>('ouvert');
  readonly animation = input<'aucune' | 'ouverture' | 'flottante' | 'ouverture-flottante'>('aucune');
  protected readonly id = `rvl${++compteur}`;
  protected readonly ombre = OMBRE;
  protected readonly decalages = DECALAGES;
  protected readonly ferme = computed(() => this.etat() !== 'ouvert');
}
