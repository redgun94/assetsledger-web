import {inject, Injectable, signal} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {Router} from '@angular/router';
import {AuthResponse, LoginRequest, UserResponse ,RegisterRequest} from '../features/auth/auth.models';
import {Observable, tap} from 'rxjs';
import {environment} from '../../environments/environment';


const TOKEN_KEY = 'assetsledger.token';
const EXPIRES_AT_KEY = 'assetsledger.expiresAt';

/** setTimeout overflows above ~24.8 days, so we never schedule beyond that. */
const MAX_TIMEOUT_MS = 2_147_483_647;

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private logoutTimer: ReturnType<typeof setTimeout> | null = null;

  readonly isLoggedIn = signal(false);

  constructor() {
    // Restore the session on page reload only if the token is still valid.
    if (this.getToken()) {
      this.isLoggedIn.set(true);
      this.scheduleAutoLogout(this.getExpiresAt()!);
    }
  }

  login(credentials : LoginRequest): Observable<AuthResponse>{
    const apiUrl = `${environment.apiUrl}/auth/login`;
    return this.http.post<AuthResponse>(apiUrl,credentials).pipe(
      tap(response => {
        // expiresIn comes in seconds (OAuth2 convention).
        const expiresAt = Date.now() + response.expiresIn * 1000;

        localStorage.setItem(TOKEN_KEY, response.accessToken);
        localStorage.setItem(EXPIRES_AT_KEY, String(expiresAt));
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

  logout(): void{
    this.clearSession();
  }

  /** Returns the token only if it exists and has not expired; otherwise clears the session. */
  getToken():string | null{
    const token = localStorage.getItem(TOKEN_KEY);
    const expiresAt = this.getExpiresAt();

    if (!token || expiresAt === null || Date.now() >= expiresAt) {
      if (token || expiresAt !== null) {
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

  private getExpiresAt(): number | null {
    const raw = localStorage.getItem(EXPIRES_AT_KEY);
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
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(EXPIRES_AT_KEY);
    this.isLoggedIn.set(false);
  }
}
