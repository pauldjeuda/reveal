import { signal } from '@angular/core';

export type TypeEnregistrement = 'son' | 'video';
export type ErreurMicro = 'refuse' | 'indisponible';

/** Enregistrement local (son ou vidéo) : le fichier reste en mémoire, jamais dans la galerie. */
export class Enregistreur {
  /** Volume réel du micro, de 0 à 1. */
  readonly niveau = signal(0);
  readonly duree = signal(0);
  flux?: MediaStream;
  private enregistreur?: MediaRecorder;
  private morceaux: Blob[] = [];
  private contexte?: AudioContext;
  private image = 0;
  private debut = 0;
  private fin?: (r: { blob: Blob; dureeS: number }) => void;
  private minuteur?: ReturnType<typeof setInterval>;

  /** Demande l'accès (micro, ou micro et appareil photo). Rejette 'refuse' ou 'indisponible'. */
  async preparer(type: TypeEnregistrement): Promise<MediaStream> {
    if (!navigator.mediaDevices?.getUserMedia) throw 'indisponible' satisfies ErreurMicro;
    try {
      this.flux = await navigator.mediaDevices.getUserMedia(type === 'video' ? { audio: true, video: { facingMode: 'environment' } } : { audio: true });
      return this.flux;
    } catch (e) {
      const nom = (e as DOMException).name;
      throw nom === 'NotAllowedError' || nom === 'SecurityError' ? ('refuse' satisfies ErreurMicro) : ('indisponible' satisfies ErreurMicro);
    }
  }

  commencer(type: TypeEnregistrement, limiteS: number, surLimite: () => void): void {
    if (!this.flux) return;
    this.morceaux = [];
    const mime = (type === 'video' ? ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'] : ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']).find((m) => MediaRecorder.isTypeSupported(m));
    this.enregistreur = new MediaRecorder(this.flux, { mimeType: mime, ...(type === 'video' ? { videoBitsPerSecond: 2_000_000 } : { audioBitsPerSecond: 48_000 }) });
    this.enregistreur.ondataavailable = (e) => { if (e.data.size) this.morceaux.push(e.data); };
    this.enregistreur.onstop = () => {
      const dureeS = Math.max(1, Math.round((performance.now() - this.debut) / 1000));
      this.fin?.({ blob: new Blob(this.morceaux, { type: this.enregistreur?.mimeType || mime }), dureeS });
    };
    this.debut = performance.now();
    this.enregistreur.start(1000);
    this.duree.set(0);
    this.minuteur = setInterval(() => {
      const s = (performance.now() - this.debut) / 1000;
      this.duree.set(s);
      if (s >= limiteS) surLimite();
    }, 250);
    this.ecouterNiveau();
  }

  private ecouterNiveau(): void {
    const piste = this.flux?.getAudioTracks()[0];
    if (!piste) return;
    try {
      this.contexte = new AudioContext();
      const analyseur = this.contexte.createAnalyser();
      analyseur.fftSize = 256;
      this.contexte.createMediaStreamSource(new MediaStream([piste])).connect(analyseur);
      const donnees = new Uint8Array(analyseur.frequencyBinCount);
      const boucle = (): void => {
        analyseur.getByteTimeDomainData(donnees);
        let max = 0;
        for (const v of donnees) max = Math.max(max, Math.abs(v - 128));
        this.niveau.set(Math.min(1, max / 64));
        this.image = requestAnimationFrame(boucle);
      };
      this.image = requestAnimationFrame(boucle);
    } catch { /* pas d'ondes : le chronomètre suffit */ }
  }

  /** Arrête et rend le fichier. */
  arreter(): Promise<{ blob: Blob; dureeS: number }> {
    return new Promise((ok) => {
      this.fin = ok;
      if (this.enregistreur && this.enregistreur.state !== 'inactive') this.enregistreur.stop();
      else ok({ blob: new Blob([]), dureeS: 0 });
      this.nettoyer(false);
    });
  }

  /** Supprime tout : flux, minuteurs, données. */
  annuler(): void {
    if (this.enregistreur && this.enregistreur.state !== 'inactive') { this.enregistreur.onstop = null; this.enregistreur.stop(); }
    this.morceaux = [];
    this.nettoyer(true);
  }

  private nettoyer(coupeFlux: boolean): void {
    clearInterval(this.minuteur);
    cancelAnimationFrame(this.image);
    this.contexte?.close().catch(() => undefined);
    this.contexte = undefined;
    this.niveau.set(0);
    if (coupeFlux) { this.flux?.getTracks().forEach((p) => p.stop()); this.flux = undefined; }
  }

  /** Coupe le micro et l'appareil photo. */
  liberer(): void {
    this.nettoyer(true);
  }
}
