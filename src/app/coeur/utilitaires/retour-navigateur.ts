/**
 * Bouton retour du navigateur : un écouteur `popstate` posé avant le démarrage d'Angular, donc avant celui du routeur.
 * Il l'empêche d'agir : c'est `NavService.retour()` qui décide de ce qui se passe (comme avec le bouton Android).
 */
let rappel: (() => void) | null = null;
let urlActuelle: () => string = () => window.location.pathname;

if (typeof window !== 'undefined') {
  window.history.pushState({ rv: 1 }, '');
  window.addEventListener('popstate', (e) => {
    if (!rappel) return;
    e.stopImmediatePropagation();
    window.history.pushState({ rv: 1 }, '', urlActuelle());
    rappel();
  });
}

export function surRetourNavigateur(f: () => void, url: () => string): void {
  rappel = f;
  urlActuelle = url;
}
