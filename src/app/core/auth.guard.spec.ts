import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  provideRouter,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';

import { authGuard, guestGuard } from './auth.guard';
import { AuthService } from './auth.service';

describe('auth guards', () => {
  const loggedIn = signal(false);
  const route = {} as ActivatedRouteSnapshot;
  const state = { url: '/clients' } as RouterStateSnapshot;

  const run = (guard: CanActivateFn) =>
    TestBed.runInInjectionContext(() => guard(route, state));

  beforeEach(() => {
    loggedIn.set(false);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { isAuthenticated: () => loggedIn() } },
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

  describe('guestGuard', () => {
    it('allows access when logged out', () => {
      expect(run(guestGuard)).toBeTrue();
    });

    it('redirects to /clients when logged in', () => {
      loggedIn.set(true);
      expect((run(guestGuard) as UrlTree).toString()).toBe('/clients');
    });
  });
});
