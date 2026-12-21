import jsQR from 'jsqr';

export type ErreurCamera = 'refuse' | 'indisponible';

/** Lecture locale d'un QR code (jsQR + getUserMedia). Aucun service Google, aucune image enregistrée. */
export class LecteurQr {
  private flux?: MediaStream;
  private image = 0;
  private toile = document.createElement('canvas');

  /** Démarre la caméra arrière ; rejette 'refuse' ou 'indisponible'. */
  async demarrer(video: HTMLVideoElement, surLu: (contenu: string) => void): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) throw 'indisponible' satisfies ErreurCamera;
    try {
      this.flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    } catch (e) {
      throw (e as DOMException).name === 'NotAllowedError' || (e as DOMException).name === 'SecurityError' ? ('refuse' satisfies ErreurCamera) : ('indisponible' satisfies ErreurCamera);
    }
    video.srcObject = this.flux;
    video.setAttribute('playsinline', 'true');
    await video.play().catch(() => undefined);
    const boucle = (): void => {
      if (video.readyState >= 2 && video.videoWidth > 0) {
        const lu = LecteurQr.decoder(video, video.videoWidth, video.videoHeight, this.toile);
        if (lu) { surLu(lu); return; }
      }
      this.image = requestAnimationFrame(boucle);
    };
    this.image = requestAnimationFrame(boucle);
  }

  arreter(): void {
    cancelAnimationFrame(this.image);
    this.flux?.getTracks().forEach((p) => p.stop());
    this.flux = undefined;
  }

  private static decoder(source: CanvasImageSource, w: number, h: number, toile: HTMLCanvasElement): string | null {
    const echelle = Math.min(1, 900 / Math.max(w, h));
    toile.width = Math.round(w * echelle);
    toile.height = Math.round(h * echelle);
    const ctx = toile.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(source, 0, 0, toile.width, toile.height);
    const donnees = ctx.getImageData(0, 0, toile.width, toile.height);
    return jsQR(donnees.data, donnees.width, donnees.height)?.data ?? null;
  }

  /** Lit un QR code dans une image choisie. Renvoie null si rien n'est lu. */
  static async lireImage(fichier: Blob): Promise<string | null> {
    try {
      const bitmap = await createImageBitmap(fichier);
      const lu = LecteurQr.decoder(bitmap, bitmap.width, bitmap.height, document.createElement('canvas'));
      bitmap.close();
      return lu;
    } catch {
      return null;
    }
  }
}
