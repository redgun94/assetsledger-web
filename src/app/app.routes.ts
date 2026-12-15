import { Routes } from '@angular/router';
import { authGuard, guestGuard, onboardingGuard, profileCompleteGuard } from './core/auth.guard';

export const routes: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/register/register.component').then((m) => m.RegisterComponent),
  },
  {
    path: 'onboarding/profile',
    canActivate: [authGuard, onboardingGuard],
    loadComponent: () =>
      import('./features/onboarding/profile-form/profile-form.component').then((m) => m.ProfileFormComponent),
  },
  {
    path: 'clients',
    canActivate: [authGuard, profileCompleteGuard],
    loadComponent: () =>
      import('./features/clients/clients-list/clients-list.component').then((m) => m.ClientsListComponent),
  },
  { path: '**', redirectTo: 'login' },
];
