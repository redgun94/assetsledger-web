import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  provideRouter,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';

import { authGuard, onboardingGuard, profileCompleteGuard } from './auth.guard';
import { AuthService } from './auth.service';

describe('auth guards', () => {
  const loggedIn = signal(false);
  const pendingProfile = signal(false);
  const route = {} as ActivatedRouteSnapshot;
  const state = { url: '/clients' } as RouterStateSnapshot;

  const run = (guard: CanActivateFn) =>
    TestBed.runInInjectionContext(() => guard(route, state));

  beforeEach(() => {
    loggedIn.set(false);
    pendingProfile.set(false);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            isAuthenticated: () => loggedIn(),
            needsOnboarding: () => pendingProfile(),
          },
        },
      ],
    });
  });

  describe('authGuard', () => {
    it('allows access when logged in', () => {
      loggedIn.set(true);
      expect(run(authGuard)).toBeTrue();
    });

    it('redirects to /login with returnUrl when logged out', () => {
      const result = run(authGuard) as UrlTree;
      expect(result.toString()).toBe('/login?returnUrl=%2Fclients');
    });
  });

  describe('profileCompleteGuard', () => {
    it('allows access when the profile is complete', () => {
      expect(run(profileCompleteGuard)).toBeTrue();
    });

    it('redirects to onboarding when the profile is pending', () => {
      pendingProfile.set(true);
      expect((run(profileCompleteGuard) as UrlTree).toString()).toBe('/onboarding/profile');
    });
  });

  describe('onboardingGuard', () => {
    it('allows access when the profile is pending', () => {
      pendingProfile.set(true);
      expect(run(onboardingGuard)).toBeTrue();
    });

    it('redirects to /clients when the profile is complete', () => {
      expect((run(onboardingGuard) as UrlTree).toString()).toBe('/clients');
    });
  });
});
