import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';

import { AuthService } from './auth.service';
import { environment } from '../../environments/environment';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  const setup = () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
    spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
  };

  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it('stores token and expiresAt on login', () => {
    setup();
    const before = Date.now();
    service.login({ email: 'a@b.com', password: 'x' }).subscribe();
    httpMock
      .expectOne(`${environment.apiUrl}/auth/login`)
      .flush({ accessToken: 'abc', tokenType: 'Bearer', expiresIn: 3600 });

    const expiresAt = Number(localStorage.getItem('assetsledger.expiresAt'));
    expect(expiresAt).toBeGreaterThanOrEqual(before + 3600_000);
    expect(service.getToken()).toBe('abc');
    expect(service.isLoggedIn()).toBeTrue();
  });

  it('restores a valid session on startup', () => {
    localStorage.setItem('assetsledger.token', 'abc');
    localStorage.setItem('assetsledger.expiresAt', String(Date.now() + 60_000));
    setup();
    expect(service.isLoggedIn()).toBeTrue();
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
      .flush({ accessToken: 'abc', tokenType: 'Bearer', expiresIn: 10 });

    expect(service.isLoggedIn()).toBeTrue();
    tick(10_000);
    expect(service.isLoggedIn()).toBeFalse();
    expect(localStorage.getItem('assetsledger.token')).toBeNull();
  }));
});
