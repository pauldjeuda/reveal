import { Component, type ElementRef, type OnDestroy, output, signal, viewChild } from '@angular/core';
import decodeQR from 'qr/decode.js';

const COTE = 480;
const PAUSE_MS = 120;

/** Lit un QR code avec la caméra. L'image reste en mémoire et n'est jamais enregistrée. */
@Component({
  selector: 'rv-scanner',
  template: `
    @if (refuse()) { <p class="note alerte" role="alert">La caméra n’est pas disponible. Autorisez-la dans les réglages du téléphone, ou utilisez les chiffres.</p> }
    @else { <video #vue autoplay playsinline [muted]="true" aria-label="Caméra : visez le code de la personne"></video> }
  `,
  styles: ':host { display: contents } video { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 20px; background: #000 }',
})
export class Scanner implements OnDestroy {
  readonly lu = output<string>();
  protected readonly refuse = signal(false);
  private readonly vue = viewChild<ElementRef<HTMLVideoElement>>('vue');
  private flux?: MediaStream;
  private minuterie?: ReturnType<typeof setTimeout>;
  private fini = false;

  constructor() { this.demarrer(); }

  private async demarrer(): Promise<void> {
    try {
      const flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } });
      if (this.fini) { flux.getTracks().forEach((t) => t.stop()); return; }
      this.flux = flux;
      this.vue()!.nativeElement.srcObject = flux;
      this.chercher(this.vue()!.nativeElement, new OffscreenCanvas(COTE, COTE).getContext('2d', { willReadFrequently: true })!);
    } catch {
      this.refuse.set(true);
    }
  }

  /** Analyse le carré central de l'image, environ huit fois par seconde. */
  private chercher(video: HTMLVideoElement, dessin: OffscreenCanvasRenderingContext2D): void {
    if (this.fini) return;
    const { videoWidth: l, videoHeight: h } = video;
    if (l) {
      const c = Math.min(l, h);
      dessin.drawImage(video, (l - c) / 2, (h - c) / 2, c, c, 0, 0, COTE, COTE);
      try {
        this.lu.emit(decodeQR(dessin.getImageData(0, 0, COTE, COTE)));
      } catch { /* aucun code dans cette image */ }
    }
    this.minuterie = setTimeout(() => this.chercher(video, dessin), PAUSE_MS);
  }

  ngOnDestroy(): void {
    this.fini = true;
    clearTimeout(this.minuterie);
    this.flux?.getTracks().forEach((t) => t.stop());
  }
}
