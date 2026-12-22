import { inject } from '@angular/core';
import { type CanActivateFn, type CanDeactivateFn, Router, type Routes } from '@angular/router';
import { Espace } from './coeur/espace';
import { Etudiant } from './coeur/etudiant';
import { Confirmation } from './commun/confirmer';

const deverrouille: CanActivateFn = () => !!inject(Espace).session() || inject(Router).parseUrl('/referent');

/** Revenir à l'accueil abandonne le signalement : prévenir si un texte est commencé, puis tout oublier. */
const abandonner: CanDeactivateFn<unknown> = async (_page, _route, _etat, { url }) => {
  if (url !== '/accueil') return true;
  const etudiant = inject(Etudiant);
  const confirmation = inject(Confirmation);
  if (etudiant.texte() && !(await confirmation.demander('Quitter sans envoyer ?', 'Votre texte et vos fichiers seront perdus. Reveal n’en garde aucune copie.', 'Quitter', 'Rester', true))) return false;
  etudiant.effacer();
  return true;
};

export const routes: Routes = [
  { path: '', loadComponent: () => import('./etudiant/bienvenue') },
  { path: 'accueil', loadComponent: () => import('./etudiant/accueil') },
  { path: 'a-propos', loadComponent: () => import('./commun/a-propos') },
  { path: 'protection', loadComponent: () => import('./commun/protection') },
  { path: 'urgence', loadComponent: () => import('./commun/urgence') },

  { path: 'signaler/etablissement', canDeactivate: [abandonner], loadComponent: () => import('./etudiant/etablissement') },
  { path: 'signaler/referent', loadComponent: () => import('./etudiant/choix-referent') },
  { path: 'signaler/recit', loadComponent: () => import('./etudiant/recit') },
  { path: 'signaler/pieces', loadComponent: () => import('./etudiant/joindre') },
  { path: 'signaler/code', loadComponent: () => import('./etudiant/code') },
  { path: 'signaler/envoye', loadComponent: () => import('./etudiant/envoye') },
  { path: 'reprendre', loadComponent: () => import('./etudiant/reprendre') },
  { path: 'dossier', loadComponent: () => import('./etudiant/dossier') },

  { path: 'referent', loadComponent: () => import('./referent/deverrouiller') },
  { path: 'referent/activer', loadComponent: () => import('./referent/activer') },
  { path: 'referent/restaurer', loadComponent: () => import('./referent/restaurer') },
  {
    path: 'referent',
    canActivateChild: [deverrouille],
    children: [
      { path: 'secours', loadComponent: () => import('./referent/secours') },
      { path: 'cle', loadComponent: () => import('./referent/cle') },
      { path: 'dossiers', loadComponent: () => import('./referent/dossiers') },
      { path: 'dossier', loadComponent: () => import('./referent/lire') },
      { path: 'repondre', loadComponent: () => import('./referent/repondre') },
    ],
  },
];
