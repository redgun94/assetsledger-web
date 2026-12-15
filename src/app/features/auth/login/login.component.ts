import {ChangeDetectionStrategy, Component, DestroyRef, inject, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {HttpErrorResponse} from '@angular/common/http';
import {NonNullableFormBuilder, ReactiveFormsModule, Validators} from '@angular/forms';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {finalize} from 'rxjs';
import {AuthService} from '../../../core/auth.service';
import {LoginRequest} from '../auth.models';

/**
 * Only same-app paths are allowed as returnUrl ("/clients?page=2").
 * Rejects absolute and protocol-relative URLs ("https://evil.com", "//evil.com", "/\\evil.com").
 */
export function safeReturnUrl(raw: string | null): string | null {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) {
    return null;
  }
  return raw;
}

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
    remember: [false],
  });

  // UI state as signals
  readonly loading = signal(false);
  readonly serverError = signal<string | null>(null);
  readonly showPassword = signal(false);

  constructor() {
    // Clear the server error as soon as the user edits the form.
    this.form.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.serverError.set(null));
  }

  togglePassword(): void {
    this.showPassword.update(v => !v);
  }

  /** Field has an error and the user already interacted with it. */
  showError(field: keyof LoginRequest, error: string): boolean {
    const control = this.form.controls[field];
    return control.hasError(error) && (control.touched || control.dirty);
  }

  onSubmit(): void {
    if (this.form.invalid || this.loading()) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.serverError.set(null);

    const {email, password, remember} = this.form.getRawValue();

    this.authService
      .login({email, password}, remember)
      .pipe(
        finalize(() => this.loading.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          // Unfinished onboarding always wins over returnUrl.
          const returnUrl = safeReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl'));
          const target = this.authService.needsOnboarding()
            ? this.authService.homeUrl()
            : returnUrl ?? this.authService.homeUrl();
          this.router.navigateByUrl(target);
        },
        error: (err: HttpErrorResponse) => {
          this.serverError.set(
            err.status === 401
              ? 'Incorrect email or password.'
              : err.status === 400
                ? 'Please enter a valid email and password.'
                : 'Something went wrong. Please try again.',
          );
        },
      });
  }
}
