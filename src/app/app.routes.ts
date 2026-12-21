import { Routes } from '@angular/router';
import { activationEnCours, dossierOuvert, etablissementConnu, etapeFaite, referentDeverrouille, restaurationEnCours } from './coeur/gardes/gardes';

/** Les routes sont chargées à la demande, par espace (étudiant, référent). */
const etudiant: Routes = [
  { path: '', loadComponent: () => import('./etudiant/ouverture/ouverture.page').then((m) => m.OuverturePage) },
  { path: 'bienvenue', loadComponent: () => import('./etudiant/bienvenue/bienvenue.page').then((m) => m.BienvenuePage) },
  { path: 'accueil', loadComponent: () => import('./etudiant/accueil/accueil.page').then((m) => m.AccueilPage) },
  { path: 'signaler/affiche', loadComponent: () => import('./etudiant/scan/scan.page').then((m) => m.ScanPage) },
  { path: 'signaler/referent', canActivate: [etablissementConnu], loadComponent: () => import('./etudiant/referent/referent.page').then((m) => m.ReferentPage) },
  { path: 'signaler/recit', canActivate: [etapeFaite('recit')], loadComponent: () => import('./etudiant/recit/recit.page').then((m) => m.RecitPage) },
  { path: 'signaler/code', canActivate: [etapeFaite('code')], loadComponent: () => import('./etudiant/code/code.page').then((m) => m.CodePage) },
  { path: 'signaler/envoi', canActivate: [etapeFaite('envoi')], loadComponent: () => import('./etudiant/envoi/envoi.page').then((m) => m.EnvoiPage) },
  { path: 'signaler/son', loadComponent: () => import('./etudiant/son/son.page').then((m) => m.SonPage) },
  { path: 'signaler/apercu', loadComponent: () => import('./etudiant/apercu/apercu.page').then((m) => m.ApercuPage) },
  { path: 'reprendre', loadComponent: () => import('./etudiant/reprendre/reprendre.page').then((m) => m.ReprendrePage) },
  { path: 'dossier', canActivate: [dossierOuvert], loadComponent: () => import('./etudiant/conversation/conversation.page').then((m) => m.ConversationPage) },
  { path: 'dossier/son', loadComponent: () => import('./etudiant/son/son.page').then((m) => m.SonPage) },
  { path: 'dossier/apercu', loadComponent: () => import('./etudiant/apercu/apercu.page').then((m) => m.ApercuPage) },
  { path: 'referent', loadComponent: () => import('./referent/deverrouillage.page').then((m) => m.DeverrouillagePage) },
  { path: 'referent/activation', loadComponent: () => import('./referent/activation.page').then((m) => m.ActivationPage) },
  { path: 'referent/code-secours', canActivate: [activationEnCours], loadComponent: () => import('./referent/code-secours.page').then((m) => m.CodeSecoursPage) },
  { path: 'referent/restaurer', loadComponent: () => import('./referent/restaurer.page').then((m) => m.RestaurerPage) },
  { path: 'referent/nouvelle-phrase', canActivate: [restaurationEnCours], loadComponent: () => import('./referent/nouvelle-phrase.page').then((m) => m.NouvellePhrasePage) },
  { path: 'referent/dossiers', canActivate: [referentDeverrouille], loadComponent: () => import('./referent/dossiers.page').then((m) => m.DossiersPage) },
  { path: 'referent/dossiers/:id', canActivate: [referentDeverrouille], loadComponent: () => import('./referent/dossier.page').then((m) => m.DossierReferentPage) },
  { path: 'referent/son', canActivate: [referentDeverrouille], loadComponent: () => import('./etudiant/son/son.page').then((m) => m.SonPage) },
  { path: 'referent/apercu', canActivate: [referentDeverrouille], loadComponent: () => import('./etudiant/apercu/apercu.page').then((m) => m.ApercuPage) },
  { path: 'referent/parametres', canActivate: [referentDeverrouille], loadComponent: () => import('./referent/parametres.page').then((m) => m.ParametresPage) },
  { path: 'urgence', loadComponent: () => import('./commun/urgence.page').then((m) => m.UrgencePage) },
  { path: 'protection', loadComponent: () => import('./commun/protection.page').then((m) => m.ProtectionPage) },
  { path: 'composants', loadComponent: () => import('./commun/composants.page').then((m) => m.ComposantsPage) },
];

export const routes: Routes = [...etudiant, { path: '**', redirectTo: '' }];
void [activationEnCours, dossierOuvert, etapeFaite, referentDeverrouille];
