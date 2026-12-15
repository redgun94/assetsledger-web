import {ChangeDetectionStrategy, Component, DestroyRef, inject, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {HttpErrorResponse} from '@angular/common/http';
import {NonNullableFormBuilder, ReactiveFormsModule, Validators} from '@angular/forms';
import {Router} from '@angular/router';
import {finalize} from 'rxjs';
import {AuthService} from '../../../core/auth.service';
import {apiErrorCode} from '../../../shared/api-error';
import {LoanOfficerService} from '../loan-officer.service';
import {Company, LoanOfficerRequest, OfficerType} from '../onboarding.models';
import {CompanySearchComponent} from '../company-search/company-search.component';

const NMLS_MAX_LENGTH = 20;

@Component({
  selector: 'app-profile-form',
  imports: [ReactiveFormsModule, CompanySearchComponent],
  templateUrl: './profile-form.component.html',
  styleUrl: './profile-form.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfileFormComponent {
  private readonly authService = inject(AuthService);
  private readonly loanOfficerService = inject(LoanOfficerService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly officerTypes: ReadonlyArray<{value: OfficerType; label: string}> = [
    {value: 'LOAN_OFFICER', label: 'Loan officer'},
    {value: 'ASSISTANT', label: 'Assistant'},
    {value: 'PROCESSOR', label: 'Processor'},
  ];

  readonly form = inject(NonNullableFormBuilder).group({
    officerType: ['LOAN_OFFICER' as OfficerType, [Validators.required]],
    nmls: ['', [Validators.required, Validators.maxLength(NMLS_MAX_LENGTH)]],
    company: [null as Company | null, [Validators.required]],
  });

  // UI state as signals
  readonly loading = signal(false);
  readonly serverError = signal<string | null>(null);
  readonly nmlsRequired = signal(true);

  constructor() {
    // Clear the server error as soon as the user edits the form.
    this.form.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.serverError.set(null));

    // Personal NMLS is mandatory only for loan officers (backend NmlsRequiredException).
    this.form.controls.officerType.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(type => this.updateNmlsValidators(type));
  }

  /** Field has an error and the user already interacted with it. */
  showError(field: keyof typeof this.form.controls, error: string): boolean {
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

    const {officerType, nmls, company} = this.form.getRawValue();
    const payload: LoanOfficerRequest = {
      officerType,
      nmls: nmls.trim() || null,
      // Non-null: the required validator passed.
      companyNmls: company!.companyNmls,
    };

    this.loanOfficerService
      .createMine(payload)
      .pipe(
        finalize(() => this.loading.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => this.finishOnboarding(),
        error: (err: HttpErrorResponse) => this.handleError(err),
      });
  }

  private handleError(err: HttpErrorResponse): void {
    switch (err.status) {
      case 404:
        // CompanyNotFoundException (e.g. the company was removed after the search)
        this.form.controls.company.setErrors({notFound: true});
        return;
      case 409:
        switch (apiErrorCode(err)) {
          case 'NMLS_TAKEN':
            this.form.controls.nmls.setErrors({taken: true});
            return;
          case 'PROFILE_ALREADY_COMPLETED':
            this.finishOnboarding();
            return;
          default:
            this.serverError.set('Something went wrong. Please try again.');
            return;
        }
      case 400:
        this.serverError.set('Please check your details and try again.');
        return;
      default:
        this.serverError.set('Something went wrong. Please try again.');
    }
  }

  /** The backend sets the account to ACTIVE once the profile exists. */
  private finishOnboarding(): void {
    this.authService.markProfileCompleted();
    this.router.navigateByUrl(this.authService.homeUrl());
  }

  private updateNmlsValidators(type: OfficerType): void {
    const nmls = this.form.controls.nmls;
    const required = type === 'LOAN_OFFICER';
    nmls.setValidators(
      required
        ? [Validators.required, Validators.maxLength(NMLS_MAX_LENGTH)]
        : [Validators.maxLength(NMLS_MAX_LENGTH)],
    );
    nmls.updateValueAndValidity({emitEvent: false});
    this.nmlsRequired.set(required);
  }
}
