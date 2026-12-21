import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: 'composants', loadComponent: () => import('./commun/composants.page').then((m) => m.ComposantsPage) },
  { path: '**', redirectTo: 'composants' },
];
