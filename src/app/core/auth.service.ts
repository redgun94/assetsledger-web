import {inject, Injectable, signal} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {Router} from '@angular/router';
import {AccountStatus, AuthResponse, LoginRequest, UserResponse ,RegisterRequest} from '../features/auth/auth.models';
import {Observable, tap} from 'rxjs';
import {environment} from '../../environments/environment';


const TOKEN_KEY = 'assetsledger.token';
const EXPIRES_AT_KEY = 'assetsledger.expiresAt';
const ACCOUNT_STATUS_KEY = 'assetsledger.accountStatus';

/** setTimeout overflows above ~24.8 days, so we never schedule beyond that. */
const MAX_TIMEOUT_MS = 2_147_483_647;

export const ONBOARDING_URL = '/onboarding/profile';
export const HOME_URL = '/clients';

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private logoutTimer: ReturnType<typeof setTimeout> | null = null;

  readonly isLoggedIn = signal(false);
  readonly accountStatus = signal<AccountStatus | null>(null);

  /**
   * Where the session lives: localStorage survives closing the browser ("Keep me signed in"),
   * sessionStorage ends with the tab. Either way the token still expires on the server's schedule.
   */
  private storage: Storage = localStorage.getItem(TOKEN_KEY) === null && sessionStorage.getItem(TOKEN_KEY) !== null
    ? sessionStorage
    : localStorage;

  constructor() {
    // Restore the session on page reload only if the token is still valid.
    if (this.getToken()) {
      this.isLoggedIn.set(true);
      this.accountStatus.set(this.storage.getItem(ACCOUNT_STATUS_KEY) as AccountStatus);
      this.scheduleAutoLogout(this.getExpiresAt()!);
    }
  }

  login(credentials : LoginRequest, remember = true): Observable<AuthResponse>{
    const apiUrl = `${environment.apiUrl}/auth/login`;
    return this.http.post<AuthResponse>(apiUrl,credentials).pipe(
      tap(response => {
        // expiresIn comes in seconds (OAuth2 convention).
        const expiresAt = Date.now() + response.expiresIn * 1000;

        this.clearSession();
        this.storage = remember ? localStorage : sessionStorage;
        this.storage.setItem(TOKEN_KEY, response.accessToken);
        this.storage.setItem(EXPIRES_AT_KEY, String(expiresAt));
        this.setAccountStatus(response.accountStatus);
        this.isLoggedIn.set(true);
        this.scheduleAutoLogout(expiresAt);
      })
    );
  }

  /** Creates the account. The API returns the new user (no token), so no session is started here. */
  register(registerData: RegisterRequest): Observable<UserResponse> {
    const apiUrl = `${environment.apiUrl}/auth/register`;
    return this.http.post<UserResponse>(apiUrl, registerData);
  }

  /**
   * The user chose to leave: the API closes their sessions on every device.
   * Best effort: this browser is signed out right away, even if the API cannot be reached.
   */
  signOut(): void {
    // Subscribe before clearing: the interceptor reads the token when the request starts.
    this.http.post<void>(`${environment.apiUrl}/auth/logout`, null).subscribe({error: () => undefined});
    this.clearSession();
  }

  /** Only clears this browser's session, e.g. when the API already rejected the token. */
  logout(): void{
    this.clearSession();
  }

  /** True while the user still has to complete the onboarding profile. */
  needsOnboarding(): boolean {
    return this.accountStatus() === 'PENDING_PROFILE';
  }

  /** Where a signed-in user belongs by default: onboarding until the profile is complete. */
  homeUrl(): string {
    return this.needsOnboarding() ? ONBOARDING_URL : HOME_URL;
  }

  /** Call after the loan officer profile is created: the backend switches the account to ACTIVE. */
  markProfileCompleted(): void {
    this.setAccountStatus('ACTIVE');
  }

  /**
   * Returns the token only if it exists and has not expired; otherwise clears the session.
   * Sessions stored before accountStatus existed are discarded so the user signs in again.
   */
  getToken():string | null{
    const token = this.storage.getItem(TOKEN_KEY);
    const expiresAt = this.getExpiresAt();
    const status = this.storage.getItem(ACCOUNT_STATUS_KEY);

    if (!token || expiresAt === null || !status || Date.now() >= expiresAt) {
      if (token || expiresAt !== null || status) {
        this.clearSession();
      }
      return null;
    }
    return token;
  }

  /** Checks expiry right now (keeps isLoggedIn in sync). Use it in guards. */
  isAuthenticated(): boolean {
    return this.getToken() !== null;
  }

  private setAccountStatus(status: AccountStatus): void {
    this.storage.setItem(ACCOUNT_STATUS_KEY, status);
    this.accountStatus.set(status);
  }

  private getExpiresAt(): number | null {
    const raw = this.storage.getItem(EXPIRES_AT_KEY);
    const value = raw === null ? NaN : Number(raw);
    return Number.isFinite(value) ? value : null;
  }

  private scheduleAutoLogout(expiresAt: number): void {
    this.cancelAutoLogout();
    const delay = Math.min(Math.max(expiresAt - Date.now(), 0), MAX_TIMEOUT_MS);

    this.logoutTimer = setTimeout(() => {
      if (this.isAuthenticated()) {
        // Timer was clamped; the token is still valid, so schedule again.
        this.scheduleAutoLogout(expiresAt);
        return;
      }
      this.router.navigate(['/login'], {queryParams: {returnUrl: this.router.url}});
    }, delay);
  }

  private cancelAutoLogout(): void {
    if (this.logoutTimer !== null) {
      clearTimeout(this.logoutTimer);
      this.logoutTimer = null;
    }
  }

  private clearSession(): void {
    this.cancelAutoLogout();
    for (const store of [localStorage, sessionStorage]) {
      store.removeItem(TOKEN_KEY);
      store.removeItem(EXPIRES_AT_KEY);
      store.removeItem(ACCOUNT_STATUS_KEY);
    }
    this.isLoggedIn.set(false);
    this.accountStatus.set(null);
  }
}
