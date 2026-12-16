import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';

import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';
import { environment } from '../../environments/environment';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  const setup = () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting(), provideRouter([])],
    });
    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
    spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
  };

  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
  afterEach(() => { localStorage.clear(); sessionStorage.clear(); });

  it('stores token and expiresAt on login', () => {
    setup();
    const before = Date.now();
    service.login({ email: 'a@b.com', password: 'x' }).subscribe();
    httpMock
      .expectOne(`${environment.apiUrl}/auth/login`)
      .flush({ accessToken: 'abc', tokenType: 'Bearer', expiresIn: 3600, accountStatus: 'PENDING_PROFILE' });

    const expiresAt = Number(localStorage.getItem('assetsledger.expiresAt'));
    expect(expiresAt).toBeGreaterThanOrEqual(before + 3600_000);
    expect(service.getToken()).toBe('abc');
    expect(service.isLoggedIn()).toBeTrue();
    expect(service.accountStatus()).toBe('PENDING_PROFILE');
    expect(service.needsOnboarding()).toBeTrue();
    expect(service.homeUrl()).toBe('/onboarding/profile');
  });

  it('goes home after the profile is completed', () => {
    setup();
    service.login({ email: 'a@b.com', password: 'x' }).subscribe();
    httpMock
      .expectOne(`${environment.apiUrl}/auth/login`)
      .flush({ accessToken: 'abc', tokenType: 'Bearer', expiresIn: 3600, accountStatus: 'PENDING_PROFILE' });

    service.markProfileCompleted();
    expect(service.needsOnboarding()).toBeFalse();
    expect(service.homeUrl()).toBe('/clients');
    expect(localStorage.getItem('assetsledger.accountStatus')).toBe('ACTIVE');
  });

  it('keeps the session in sessionStorage when not remembered', () => {
    setup();
    service.login({ email: 'a@b.com', password: 'x' }, false).subscribe();
    httpMock
      .expectOne(`${environment.apiUrl}/auth/login`)
      .flush({ accessToken: 'abc', tokenType: 'Bearer', expiresIn: 3600, accountStatus: 'ACTIVE' });

    expect(sessionStorage.getItem('assetsledger.token')).toBe('abc');
    expect(localStorage.getItem('assetsledger.token')).toBeNull();
    expect(service.getToken()).toBe('abc');

    service.logout();
    expect(sessionStorage.getItem('assetsledger.token')).toBeNull();
  });

  it('signs out on the API with the token and clears the session without waiting', () => {
    localStorage.setItem('assetsledger.token', 'abc');
    localStorage.setItem('assetsledger.expiresAt', String(Date.now() + 60_000));
    localStorage.setItem('assetsledger.accountStatus', 'ACTIVE');
    setup();

    service.signOut();

    expect(service.isLoggedIn()).toBeFalse();
    expect(localStorage.getItem('assetsledger.token')).toBeNull();
    const req = httpMock.expectOne(`${environment.apiUrl}/auth/logout`);
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Authorization')).toBe('Bearer abc');
    // A failing API must not surface an error: the user is already signed out here.
    req.flush({}, { status: 500, statusText: 'Error' });
  });

  it('restores a session kept in sessionStorage', () => {
    sessionStorage.setItem('assetsledger.token', 'abc');
    sessionStorage.setItem('assetsledger.expiresAt', String(Date.now() + 60_000));
    sessionStorage.setItem('assetsledger.accountStatus', 'ACTIVE');
    setup();
    expect(service.isLoggedIn()).toBeTrue();
  });

  it('restores a valid session on startup', () => {
    localStorage.setItem('assetsledger.token', 'abc');
    localStorage.setItem('assetsledger.expiresAt', String(Date.now() + 60_000));
    localStorage.setItem('assetsledger.accountStatus', 'ACTIVE');
    setup();
    expect(service.isLoggedIn()).toBeTrue();
    expect(service.accountStatus()).toBe('ACTIVE');
  });

  it('discards a session stored without accountStatus', () => {
    localStorage.setItem('assetsledger.token', 'abc');
    localStorage.setItem('assetsledger.expiresAt', String(Date.now() + 60_000));
    setup();
    expect(service.isLoggedIn()).toBeFalse();
    expect(localStorage.getItem('assetsledger.token')).toBeNull();
  });

  it('discards an expired session on startup', () => {
    localStorage.setItem('assetsledger.token', 'abc');
    localStorage.setItem('assetsledger.expiresAt', String(Date.now() - 1));
    setup();
    expect(service.isLoggedIn()).toBeFalse();
    expect(localStorage.getItem('assetsledger.token')).toBeNull();
  });

  it('discards a token without expiresAt (legacy session)', () => {
    localStorage.setItem('assetsledger.token', 'abc');
    setup();
    expect(service.isAuthenticated()).toBeFalse();
  });

  it('logs out automatically when the token expires', fakeAsync(() => {
    setup();
    service.login({ email: 'a@b.com', password: 'x' }).subscribe();
    httpMock
      .expectOne(`${environment.apiUrl}/auth/login`)
      .flush({ accessToken: 'abc', tokenType: 'Bearer', expiresIn: 10, accountStatus: 'ACTIVE' });

    expect(service.isLoggedIn()).toBeTrue();
    tick(10_000);
    expect(service.isLoggedIn()).toBeFalse();
    expect(localStorage.getItem('assetsledger.token')).toBeNull();
    expect(localStorage.getItem('assetsledger.accountStatus')).toBeNull();
    expect(service.accountStatus()).toBeNull();
  }));
});
