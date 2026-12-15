import {ChangeDetectionStrategy, Component, DestroyRef, inject, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {HttpErrorResponse} from '@angular/common/http';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import {Router, RouterLink} from '@angular/router';
import {finalize, switchMap, tap} from 'rxjs';
import {AuthService} from '../../../core/auth.service';
import {RegisterRequest} from '../auth.models';
import {normalizePhone, phoneValidator} from '../../../shared/phone';

/** RegisterRequest field (as named in the API's validation errors) → form control. */
const API_FIELD_TO_CONTROL: Record<string, 'firstName' | 'lastName' | 'email' | 'phone' | 'password'> = {
  name: 'firstName',
  lastName: 'lastName',
  email: 'email',
  phone: 'phone',
  password: 'password',
};

/** Group-level validator: sets `passwordMismatch` when the two passwords differ. */
const passwordsMatch: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const password = group.get('password')?.value;
  const confirm = group.get('confirmPassword')?.value;
  return password && confirm && password !== confirm ? {passwordMismatch: true} : null;
};

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './register.component.html',
  styleUrl: './register.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegisterComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly form = inject(NonNullableFormBuilder).group(
    {
      firstName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(64)]],
      lastName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(64)]],
      email: ['', [Validators.required, Validators.email]],
      phone: ['', [Validators.required, phoneValidator]],
      password: ['', [Validators.required, Validators.minLength(12), Validators.maxLength(256)]],
      confirmPassword: ['', [Validators.required]],
      acceptTerms: [false, [Validators.requiredTrue]],
    },
    {validators: passwordsMatch},
  );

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
  showError(field: keyof typeof this.form.controls, error: string): boolean {
    const control = this.form.controls[field];
    return control.hasError(error) && (control.touched || control.dirty);
  }

  /** Message the API returned for this field on the last submit (cleared when the user edits it). */
  serverErrorFor(field: keyof typeof this.form.controls): string | null {
    return this.form.controls[field].getError('server') ?? null;
  }

  /** Passwords differ and the user already touched the confirmation field. */
  showMismatch(): boolean {
    const confirm = this.form.controls.confirmPassword;
    return this.form.hasError('passwordMismatch') && (confirm.touched || confirm.dirty);
  }

  onSubmit(): void {
    if (this.form.invalid || this.loading()) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.serverError.set(null);

    // Send only what the API expects (no confirmPassword / acceptTerms).
    const {firstName, lastName, email, phone, password} = this.form.getRawValue();
    // Send digits only ("+1 (555) 000-0000" → "5550000000") so the stored format is consistent.
    // Non-null: phoneValidator passed.
    const payload: RegisterRequest = {name: firstName, lastName, email, phone: normalizePhone(phone)!, password};

    // Register returns no token, so sign in right away to continue onboarding with a session.
    let registered = false;

    this.authService
      .register(payload)
      .pipe(
        tap(() => (registered = true)),
        switchMap(() => this.authService.login({email, password})),
        finalize(() => this.loading.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.router.navigateByUrl(this.authService.homeUrl());
        },
        error: (err: HttpErrorResponse) => {
          if (registered) {
            // Account exists but auto sign-in failed: let the user sign in manually.
            this.router.navigate(['/login'], {queryParams: {returnUrl: '/onboarding/profile'}});
            return;
          }
          if (err.status === 400 && this.applyFieldErrors(err)) {
            return;
          }
          this.serverError.set(
            err.status === 409
              ? 'An account with this email already exists.'
              : err.status === 400
                ? 'Please check your details and try again.'
                : 'Something went wrong. Please try again.',
          );
        },
      });
  }

  /**
   * Shows the API's per-field validation messages (ProblemDetail `errors`) under each input.
   * Returns false when none of them maps to a form field, so the caller shows a general message.
   */
  private applyFieldErrors(err: HttpErrorResponse): boolean {
    const errors: Record<string, string> | undefined = err.error?.errors;
    if (!errors) {
      return false;
    }

    let applied = false;
    for (const [apiField, message] of Object.entries(errors)) {
      const field = API_FIELD_TO_CONTROL[apiField];
      if (!field) {
        continue;
      }
      const control = this.form.controls[field];
      control.setErrors({...control.errors, server: message});
      control.markAsTouched();
      applied = true;
    }
    return applied;
  }
}
