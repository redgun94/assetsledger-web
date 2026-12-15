import {ChangeDetectionStrategy, Component, DestroyRef, inject, signal, viewChild} from '@angular/core';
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
import {Router} from '@angular/router';
import {finalize} from 'rxjs';
import {AuthService} from '../../../core/auth.service';
import {apiErrorCode} from '../../../shared/api-error';
import {CompanyService} from '../company.service';
import {LoanOfficerService} from '../loan-officer.service';
import {Company, CompanyRequest, CompanyType, LoanOfficerRequest, OfficerType} from '../onboarding.models';
import {CompanySearchComponent} from '../company-search/company-search.component';

const NMLS_MAX_LENGTH = 20;
const COMPANY_NAME_MAX_LENGTH = 64;

const ADDRESS_FIELDS = ['street', 'city', 'state', 'zipCode'] as const;

/** The company address is optional, but the API rejects a partial one: fill all four fields or none. */
const addressAllOrNone: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const filled = ADDRESS_FIELDS.filter(field => String(group.get(field)?.value ?? '').trim() !== '');
  return filled.length === 0 || filled.length === ADDRESS_FIELDS.length ? null : {addressIncomplete: true};
};

type CompanyField = 'companyName' | 'nmls' | 'companyType' | (typeof ADDRESS_FIELDS)[number];

/** CompanyRequestDto field (as named in the API's validation errors) → new-company form control. */
const API_COMPANY_FIELD_TO_CONTROL: Record<string, CompanyField> = {
  companyName: 'companyName',
  nmls: 'nmls',
  companyType: 'companyType',
  'address.street': 'street',
  'address.city': 'city',
  'address.state': 'state',
  'address.zipCode': 'zipCode',
};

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
  private readonly companyService = inject(CompanyService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly companySearch = viewChild(CompanySearchComponent);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly officerTypes: ReadonlyArray<{value: OfficerType; label: string}> = [
    {value: 'LOAN_OFFICER', label: 'Loan officer'},
    {value: 'ASSISTANT', label: 'Assistant'},
    {value: 'PROCESSOR', label: 'Processor'},
  ];

  readonly companyTypes: ReadonlyArray<{value: CompanyType; label: string}> = [
    {value: 'BROKER', label: 'Broker'},
    {value: 'LENDER', label: 'Lender'},
    {value: 'OTHER', label: 'Other'},
  ];

  readonly form = this.fb.group({
    officerType: ['LOAN_OFFICER' as OfficerType, [Validators.required]],
    nmls: ['', [Validators.required, Validators.maxLength(NMLS_MAX_LENGTH)]],
    company: [null as Company | null, [Validators.required]],
  });

  /** "Add a new company" sub-form, shown when the user cannot find their company. */
  readonly companyForm = this.fb.group(
    {
      companyName: ['', [Validators.required, Validators.maxLength(COMPANY_NAME_MAX_LENGTH)]],
      nmls: ['', [Validators.required, Validators.maxLength(NMLS_MAX_LENGTH)]],
      companyType: ['BROKER' as CompanyType, [Validators.required]],
      street: ['', [Validators.maxLength(150)]],
      city: ['', [Validators.maxLength(100)]],
      state: ['', [Validators.pattern(/^\s*[A-Za-z]{2}\s*$/)]],
      zipCode: ['', [Validators.pattern(/^\s*\d{5}(-\d{4})?\s*$/)]],
    },
    {validators: addressAllOrNone},
  );

  // UI state as signals
  readonly loading = signal(false);
  readonly serverError = signal<string | null>(null);
  readonly nmlsRequired = signal(true);

  readonly addingCompany = signal(false);
  readonly savingCompany = signal(false);
  readonly companyAttempted = signal(false);
  readonly companyError = signal<string | null>(null);
  readonly companyNotice = signal<string | null>(null);

  constructor() {
    // Clear the server error as soon as the user edits the form.
    this.form.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.serverError.set(null));
    this.companyForm.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.companyError.set(null));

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

  /** New-company field has an error and the user interacted with it (or tried to save). */
  showCompanyError(field: CompanyField, error: string): boolean {
    const control = this.companyForm.controls[field];
    return control.hasError(error) && (control.touched || control.dirty || this.companyAttempted());
  }

  /** Message the API returned for this new-company field (cleared when the user edits it). */
  companyServerError(field: CompanyField): string | null {
    return this.companyForm.controls[field].getError('server') ?? null;
  }

  /** Opens the new-company form, prefilled with what the user searched for. */
  startAddCompany(name?: string): void {
    const companyName = (name ?? this.companySearch()?.query() ?? '').trim().slice(0, COMPANY_NAME_MAX_LENGTH);
    this.companyForm.reset();
    this.companyForm.patchValue({companyName});
    this.form.controls.company.setValue(null);
    this.companyAttempted.set(false);
    this.companyError.set(null);
    this.companyNotice.set(null);
    this.addingCompany.set(true);
  }

  cancelAddCompany(): void {
    this.addingCompany.set(false);
    this.companyError.set(null);
  }

  /** Enter inside the new-company fields saves the company instead of submitting the profile. */
  onCompanyEnter(event: Event): void {
    if (event.target instanceof HTMLButtonElement) {
      return;
    }
    event.preventDefault();
    this.saveCompany();
  }

  saveCompany(): void {
    this.companyAttempted.set(true);
    if (this.companyForm.invalid || this.savingCompany()) {
      this.companyForm.markAllAsTouched();
      return;
    }

    const value = this.companyForm.getRawValue();
    const hasAddress = ADDRESS_FIELDS.some(field => value[field].trim() !== '');
    const request: CompanyRequest = {
      nmls: value.nmls.trim(),
      companyName: value.companyName.trim(),
      companyType: value.companyType,
      address: hasAddress
        ? {
            street: value.street.trim(),
            city: value.city.trim(),
            state: value.state.trim().toUpperCase(),
            zipCode: value.zipCode.trim(),
          }
        : null,
    };

    this.savingCompany.set(true);
    this.companyError.set(null);

    this.companyService
      .create(request)
      .pipe(
        finalize(() => this.savingCompany.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: company => this.useCompany(company, null),
        error: (err: HttpErrorResponse) => this.handleCompanyError(err),
      });
  }

  onSubmit(): void {
    if (this.addingCompany()) {
      this.companyError.set('Add the new company, or cancel, before continuing.');
      return;
    }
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

  /** Selects the company in the profile form and goes back to the search view. */
  private useCompany(company: Company, notice: string | null): void {
    this.form.controls.company.setValue(company);
    this.form.controls.company.markAsTouched();
    this.addingCompany.set(false);
    this.companyNotice.set(notice);
  }

  private handleCompanyError(err: HttpErrorResponse): void {
    const existing: Company | undefined = err.error?.existingCompany;
    if (err.status === 409 && apiErrorCode(err) === 'COMPANY_ALREADY_EXISTS' && existing) {
      this.useCompany(existing, `A company with NMLS ${existing.companyNmls} already exists, so we selected it.`);
      return;
    }
    if (err.status === 400 && this.applyCompanyFieldErrors(err)) {
      return;
    }
    this.companyError.set(
      err.status === 400
        ? 'Please check the company details and try again.'
        : 'Something went wrong. Please try again.',
    );
  }

  /** Shows the API's per-field validation messages under each new-company input. */
  private applyCompanyFieldErrors(err: HttpErrorResponse): boolean {
    const errors: Record<string, string> | undefined = err.error?.errors;
    let applied = false;
    for (const [apiField, message] of Object.entries(errors ?? {})) {
      const field = API_COMPANY_FIELD_TO_CONTROL[apiField];
      if (field) {
        const control = this.companyForm.controls[field];
        control.setErrors({...control.errors, server: message});
        control.markAsTouched();
        applied = true;
      }
    }
    return applied;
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
