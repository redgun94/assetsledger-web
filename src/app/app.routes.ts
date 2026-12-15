import { Routes } from '@angular/router';
import { authGuard, onboardingGuard, profileCompleteGuard } from './core/auth.guard';

export const routes: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  // Login and register stay reachable even with a valid stored session (e.g. to switch accounts).
  {
    path: 'login',
    loadComponent: () =>
      import('./features/auth/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'register',
    loadComponent: () =>
      import('./features/auth/register/register.component').then((m) => m.RegisterComponent),
  },
  {
    path: 'onboarding/profile',
    canActivate: [authGuard, onboardingGuard],
    loadComponent: () =>
      import('./features/onboarding/profile-form/profile-form.component').then((m) => m.ProfileFormComponent),
  },
  // Signed-in pages share the app shell (sidebar). Each child is a section of the sidebar.
  {
    path: '',
    canActivate: [authGuard, profileCompleteGuard],
    loadComponent: () => import('./shared/layout.component').then((m) => m.LayoutComponent),
    children: [
      {
        path: 'clients',
        loadComponent: () =>
          import('./features/clients/clients-list/clients-list.component').then((m) => m.ClientsListComponent),
      },
      {
        path: 'clients/:id',
        loadComponent: () =>
          import('./features/clients/client-detail/client-detail.component').then((m) => m.ClientDetailComponent),
      },
    ],
  },
  { path: '**', redirectTo: 'login' },
];
