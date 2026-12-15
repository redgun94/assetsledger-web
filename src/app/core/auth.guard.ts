import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService, HOME_URL, ONBOARDING_URL } from './auth.service';

/** Allows access only to authenticated users; otherwise redirects to /login keeping the target URL. */
export const authGuard: CanActivateFn = (_route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isAuthenticated()) {
    return true;
  }

  return router.createUrlTree(['/login'], {
    queryParams: { returnUrl: state.url },
  });
};

/** Keeps authenticated users away from guest-only pages (login, register). */
export const guestGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  return authService.isAuthenticated() ? router.parseUrl(authService.homeUrl()) : true;
};

/** Use after authGuard: sends users who have not finished onboarding to the profile form. */
export const profileCompleteGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  return authService.needsOnboarding() ? router.parseUrl(ONBOARDING_URL) : true;
};

/** Use after authGuard: the onboarding form is only for users whose profile is still pending. */
export const onboardingGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  return authService.needsOnboarding() ? true : router.parseUrl(HOME_URL);
};
