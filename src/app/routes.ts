import { inject } from '@angular/core';
import { type CanActivateFn, type CanDeactivateFn, Router, type Routes } from '@angular/router';
import { type Role, Session } from './coeur/session';
import { Etudiant } from './coeur/etudiant';
import { Confirmation } from './commun/confirmer';

const reserve = (role: Role): CanActivateFn => () => inject(Session).ouverte()?.role === role || inject(Router).parseUrl('/espace');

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

  { path: 'espace', loadComponent: () => import('./espace/ouvrir') },
  { path: 'espace/activer', loadComponent: () => import('./espace/activer') },
  { path: 'espace/retrouver', loadComponent: () => import('./espace/retrouver') },
  { path: 'espace/secours', canActivate: [reserve('referent')], loadComponent: () => import('./espace/secours') },
  { path: 'espace/confirmation', canActivate: [reserve('referent')], loadComponent: () => import('./espace/confirmation') },
  {
    path: 'referent',
    canActivateChild: [reserve('referent')],
    children: [
      { path: 'dossiers', loadComponent: () => import('./referent/dossiers') },
      { path: 'dossier', loadComponent: () => import('./referent/lire') },
      { path: 'repondre', loadComponent: () => import('./referent/repondre') },
    ],
  },
  {
    path: 'admin',
    canActivateChild: [reserve('admin')],
    children: [
      { path: '', loadComponent: () => import('./admin/accueil') },
      { path: 'etablissement/nouveau', data: { sujet: 'nouvel-etablissement' }, loadComponent: () => import('./admin/fiche') },
      { path: 'etablissement/:id', data: { sujet: 'etablissement' }, loadComponent: () => import('./admin/fiche') },
      { path: 'etablissement/:id/campus', data: { sujet: 'nouveau-campus' }, loadComponent: () => import('./admin/fiche') },
      { path: 'campus/:id', loadComponent: () => import('./admin/campus') },
      { path: 'campus/:id/modifier', data: { sujet: 'campus' }, loadComponent: () => import('./admin/fiche') },
      { path: 'referent/:id', data: { sujet: 'referent' }, loadComponent: () => import('./admin/fiche') },
      { path: 'confirmer/:id', loadComponent: () => import('./admin/confirmer') },
    ],
  },
];
