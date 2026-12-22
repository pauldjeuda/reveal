import { Component, type ElementRef, type OnDestroy, model, signal, viewChild } from '@angular/core';
import { LIMITES, PIECES_MAX, duree, poids } from '../coeur/constantes';
import type { Piece } from '../coeur/etudiant';
import type { TypePiece } from '../coeur/protocole';
import { Icone } from './icone';

/** Ajoute une photo, un son ou une vidéo. Rien n'est écrit sur le téléphone. */
@Component({
  selector: 'rv-pieces',
  imports: [Icone],
  template: `
    @if (enCours(); as type) {
      <div class="note calme capture">
        @if (type === 'video') { <video #apercu class="apercu" autoplay playsinline [muted]="true"></video> }
        <p role="timer"><strong>{{ type === 'son' ? 'Enregistrement du son' : 'Vidéo en cours' }}</strong> {{ duree(secondes()) }} / {{ duree(limites[type].duree) }}</p>
        <button class="pastille alerte" (click)="arreter()">Arrêter et garder</button>
        <button class="lien" (click)="annuler()">Annuler</button>
      </div>
    } @else {
      @for (p of pieces(); track p; let i = $index) {
        <div class="ligne">
          <rv-icone [nom]="p.type" />
          <p>{{ noms[p.type] }}, {{ p.duree ? duree(p.duree) + ', ' : '' }}{{ poids(p.blob.size) }}<br><span class="doux">{{ p.type === 'photo' ? 'Position retirée' : 'Sans position ni modèle de téléphone' }}</span></p>
          <button class="lien rouge" (click)="retirer(i)">Retirer</button>
        </div>
      }
      @if (pieces().length < max) {
        <label class="ligne">
          <rv-icone nom="photo" /><p>Photo ou capture d’écran<br><span class="doux">5 Mo au plus</span></p>
          <input type="file" accept="image/*" (change)="choisirPhoto($event)">
        </label>
        <button class="ligne" (click)="enregistrer('son')"><rv-icone nom="son" /><p>Enregistrer un son<br><span class="doux">5 minutes, 10 Mo au plus</span></p></button>
        <button class="ligne" (click)="enregistrer('video')"><rv-icone nom="video" /><p>Filmer<br><span class="doux">60 secondes, 25 Mo au plus</span></p></button>
      }
      @if (erreur()) { <p class="note alerte" role="alert">{{ erreur() }}</p> }
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column }
    .ligne { flex-direction: row; justify-content: flex-start; font-weight: 400; position: relative; cursor: pointer }
    .ligne p { flex: 1 }
    .ligne rv-icone { width: 48px; height: 48px; align-items: center; justify-content: center; border-radius: 16px; background: var(--calme); color: var(--titre) }
    label:focus-within { outline: 3px solid var(--titre) }
    input { position: absolute; opacity: 0; width: 1px }
    .capture { display: flex; flex-direction: column; align-items: center; gap: 12px; text-align: center }
    .note.alerte { margin-top: 14px }
  `,
})
export class Pieces implements OnDestroy {
  readonly pieces = model.required<Piece[]>();
  readonly enCours = signal<'son' | 'video' | null>(null);
  protected readonly secondes = signal(0);
  protected readonly erreur = signal('');
  protected readonly limites = LIMITES;
  protected readonly max = PIECES_MAX;
  protected readonly noms: Record<TypePiece, string> = { photo: 'Photo', son: 'Son', video: 'Vidéo' };
  protected readonly duree = duree;
  protected readonly poids = poids;

  private readonly apercu = viewChild<ElementRef<HTMLVideoElement>>('apercu');
  private enregistreur?: MediaRecorder;
  private minuterie?: ReturnType<typeof setInterval>;

  /** Redessine la photo : la position, la date et le modèle du téléphone disparaissent. */
  protected async choisirPhoto(e: Event): Promise<void> {
    const champ = e.target as HTMLInputElement;
    const fichier = champ.files?.[0];
    champ.value = '';
    if (!fichier) return;
    this.erreur.set('');
    try {
      const image = await createImageBitmap(fichier);
      const echelle = Math.min(1, 2400 / Math.max(image.width, image.height));
      const toile = new OffscreenCanvas(Math.round(image.width * echelle), Math.round(image.height * echelle));
      toile.getContext('2d')!.drawImage(image, 0, 0, toile.width, toile.height);
      image.close();
      this.ajouter('photo', await toile.convertToBlob({ type: 'image/jpeg', quality: 0.85 }), 0);
    } catch {
      this.erreur.set('Cette image ne peut pas être lue. Choisissez-en une autre.');
    }
  }

  protected async enregistrer(type: 'son' | 'video'): Promise<void> {
    this.erreur.set('');
    let flux: MediaStream;
    try {
      flux = await navigator.mediaDevices.getUserMedia({
        audio: true, video: type === 'video' && { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
      });
    } catch {
      this.erreur.set(`${type === 'son' ? 'Le micro est refusé' : 'La caméra ou le micro est refusé'}. Vous pouvez continuer avec le texte.`);
      return;
    }
    const morceaux: Blob[] = [];
    const enregistreur = new MediaRecorder(flux, { audioBitsPerSecond: 64_000, videoBitsPerSecond: 2_500_000 });
    enregistreur.ondataavailable = ({ data }) => morceaux.push(data);
    enregistreur.onstop = () => {
      flux.getTracks().forEach((t) => t.stop());
      clearInterval(this.minuterie);
      if (this.enCours()) this.ajouter(type, new Blob(morceaux), this.secondes());
      this.enCours.set(null);
    };
    this.enregistreur = enregistreur;
    this.secondes.set(0);
    this.enCours.set(type);
    enregistreur.start();
    if (type === 'video') setTimeout(() => { this.apercu()!.nativeElement.srcObject = flux; });
    this.minuterie = setInterval(() => {
      this.secondes.update((n) => n + 1);
      if (this.secondes() >= LIMITES[type].duree) this.arreter();
    }, 1000);
  }

  protected arreter(): void { this.enregistreur?.stop(); }
  protected annuler(): void {
    this.enCours.set(null);
    this.arreter();
  }
  protected retirer(i: number): void { this.pieces.update((p) => p.filter((_, j) => j !== i)); }

  ngOnDestroy(): void { if (this.enCours()) this.annuler(); }

  private ajouter(type: TypePiece, blob: Blob, sec: number): void {
    if (blob.size > LIMITES[type].octets) this.erreur.set(`Ce fichier est trop lourd : ${poids(blob.size)}.`);
    else this.pieces.update((p) => [...p, { type, blob, duree: sec }]);
  }
}
