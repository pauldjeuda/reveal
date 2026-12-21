import { ChangeDetectionStrategy, Component, Injectable, inject, signal } from '@angular/core';

interface Message { texte: string; action?: { libelle: string; faire: () => void } }

/** Petit message temporaire (« Fichier retiré. Annuler » pendant 5 s). */
@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly courant = signal<Message | null>(null);
  private minuteur: ReturnType<typeof setTimeout> | undefined;
  montrer(texte: string, action?: Message['action'], dureeMs = 5000): void {
    clearTimeout(this.minuteur);
    this.courant.set({ texte, action });
    this.minuteur = setTimeout(() => this.courant.set(null), dureeMs);
  }
  fermer(): void { clearTimeout(this.minuteur); this.courant.set(null); }
}

@Component({
  selector: 'rv-toast',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  @if (toast.courant(); as m) {
    <div class="toast" role="status" aria-live="polite">
      <span>{{ m.texte }}</span>
      @if (m.action; as a) { <button type="button" class="pressable" (click)="a.faire(); toast.fermer()">{{ a.libelle }}</button> }
    </div>
  }`,
  styles: `
  .toast { position: absolute; left: 24px; right: 24px; bottom: calc(96px + env(safe-area-inset-bottom)); z-index: 60; display: flex; align-items: center; justify-content: space-between; gap: 12px;
    background: var(--r-texte); color: var(--r-fond); border-radius: 14px; padding: 4px 8px 4px 18px; min-height: 52px; animation: arrive var(--r-duree-courte) ease-out; }
  button { background: none; border: 0; color: var(--r-abricot); font-weight: 700; font-size: 1rem; min-height: 48px; padding: 0 14px; cursor: pointer; }
  @keyframes arrive { from { opacity: 0; transform: translateY(8px); } }
  `,
})
export class RvToast {
  protected readonly toast = inject(ToastService);
}
