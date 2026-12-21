import { Injectable, signal } from '@angular/core';

/** Vrai quand l'écran est visible : les animations en boucle s'arrêtent sinon. */
@Injectable({ providedIn: 'root' })
export class VisibiliteService {
  readonly visible = signal(typeof document === 'undefined' || !document.hidden);
  constructor() {
    document.addEventListener('visibilitychange', () => this.visible.set(!document.hidden));
  }
}
