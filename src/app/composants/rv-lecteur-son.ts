import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { PieceJointe } from '../coeur/modeles/piece-jointe';
import { minutesSecondes } from '../coeur/utilitaires/duree';
import { TextePipe } from '../coeur/utilitaires/textes';
import { RvIcone } from './rv-icone';

/**
 * Lecteur de son : lecture, pause, progression, durée. Le son est lu depuis la mémoire (objet Blob), jamais enregistré.
 * Sans Blob (données fictives), la lecture est simulée.
 */
@Component({
  selector: 'rv-lecteur-son',
  imports: [RvIcone, TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <div class="lecteur">
    <button type="button" class="bouton pressable" (click)="basculer()" [attr.aria-label]="(lecture() ? 'lecteur.pause' : 'lecteur.lire') | t">
      <rv-icone [nom]="lecture() ? 'pause' : 'lecture'" [taille]="22" />
    </button>
    <div class="barre" role="progressbar" [attr.aria-label]="'lecteur.progression' | t" aria-valuemin="0" aria-valuemax="100" [attr.aria-valuenow]="pourcent()">
      <span class="rempli" [style.width.%]="pourcent()"></span>
    </div>
    <span class="duree mono">{{ temps() }}</span>
  </div>`,
  styles: `
  :host { display: block; }
  .lecteur { display: flex; align-items: center; gap: 12px; min-height: 48px; }
  .bouton { width: 48px; height: 48px; border-radius: 24px; border: 0; background: var(--r-primaire); color: var(--r-sur-primaire); display: flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; }
  .barre { flex: 1; height: 6px; border-radius: 3px; background: var(--r-progression-vide); overflow: hidden; }
  .rempli { display: block; height: 100%; background: var(--r-titre); }
  .duree { font-size: .9375rem; color: var(--r-texte-doux); min-width: 3.2em; text-align: right; }
  `,
})
export class RvLecteurSon {
  readonly piece = input.required<PieceJointe>();
  protected readonly lecture = signal(false);
  protected readonly position = signal(0);
  protected readonly total = computed(() => this.piece().dureeS ?? 0);
  protected readonly pourcent = computed(() => (this.total() ? Math.min(100, Math.round((this.position() / this.total()) * 100)) : 0));
  protected readonly temps = computed(() => minutesSecondes(this.lecture() || this.position() ? this.position() : this.total()));
  private audio: HTMLAudioElement | null = null;
  private url: string | null = null;
  private minuteur: ReturnType<typeof setInterval> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.nettoyer());
  }

  protected basculer(): void {
    if (this.lecture()) { this.arreter(); return; }
    const blob = this.piece().blob;
    if (blob && typeof Audio !== 'undefined') {
      if (!this.audio) {
        this.url = URL.createObjectURL(blob);
        this.audio = new Audio(this.url);
        this.audio.ontimeupdate = () => this.position.set(this.audio?.currentTime ?? 0);
        this.audio.onended = () => { this.lecture.set(false); this.position.set(0); };
      }
      this.audio.play().then(() => this.lecture.set(true)).catch(() => this.lecture.set(false));
    } else {
      this.lecture.set(true);
      this.minuteur = setInterval(() => {
        const p = this.position() + 0.25;
        if (p >= this.total()) { this.arreter(); this.position.set(0); } else this.position.set(p);
      }, 250);
    }
  }

  private arreter(): void {
    this.audio?.pause();
    clearInterval(this.minuteur);
    this.lecture.set(false);
  }

  private nettoyer(): void {
    this.arreter();
    if (this.url) URL.revokeObjectURL(this.url);
    this.audio = null;
    this.url = null;
  }
}
