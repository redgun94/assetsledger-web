import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {HttpErrorResponse} from '@angular/common/http';
import {NonNullableFormBuilder, ReactiveFormsModule, Validators} from '@angular/forms';
import {finalize} from 'rxjs';
import {apiErrorCode} from '../../../shared/api-error';
import {formatPhone, normalizePhone, phoneValidator} from '../../../shared/phone';
import {ClientService} from '../client.service';
import {Client, ClientRequest} from '../models';

/** Label of each form field, as used in its "is required" message. */
const LABELS = {
  firstName: 'First name',
  lastName: 'Last name',
  email: 'Email',
  phone: 'Phone',
  ssnLast4: 'SSN',
  street: 'Street',
  city: 'City',
  state: 'State',
  zipCode: 'ZIP',
  loanNumber: 'Loan number',
  lender: 'Lender',
};

type ClientField = keyof typeof LABELS;

/** Messages for values with the wrong format. */
const INVALID: Partial<Record<ClientField, string>> = {
  email: 'Enter a valid email address.',
  phone: 'Enter a 10-digit US phone number.',
  ssnLast4: 'Enter only the last 4 digits.',
  state: 'Use 2 letters.',
  zipCode: 'Enter a valid ZIP.',
};

/** Modal form to add a client or edit an existing one. */
@Component({
  selector: 'app-client-form-dialog',
  imports: [ReactiveFormsModule],
  templateUrl: './client-form-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientFormDialogComponent {
  private readonly clientService = inject(ClientService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  /** Emits the client as stored by the API. */
  readonly saved = output<Client>();

  /** The client being edited; null when adding a new one. */
  readonly editing = signal<Client | null>(null);

  readonly form = inject(NonNullableFormBuilder).group({
    firstName: ['', [Validators.required, Validators.maxLength(120)]],
    lastName: ['', [Validators.required, Validators.maxLength(150)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
    phone: ['', [Validators.required, phoneValidator]],
    ssnLast4: ['', [Validators.required, Validators.pattern(/^\d{4}$/)]],
    street: ['', [Validators.required, Validators.maxLength(150)]],
    city: ['', [Validators.required, Validators.maxLength(100)]],
    state: ['', [Validators.required, Validators.pattern(/^\s*[A-Za-z]{2}\s*$/)]],
    zipCode: ['', [Validators.required, Validators.pattern(/^\s*\d{5}(-\d{4})?\s*$/)]],
    loanNumber: ['', [Validators.maxLength(50)]],
    lender: ['', [Validators.maxLength(150)]],
  });
  readonly saving = signal(false);
  readonly formError = signal<string | null>(null);

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.formError.set(null));
  }

  /** Opens empty to add a client, or filled in to edit the given one. */
  open(client: Client | null = null): void {
    this.editing.set(client);
    this.form.reset(
      client
        ? {
            firstName: client.firstName,
            lastName: client.lastName,
            email: client.email,
            phone: formatPhone(client.phone),
            ssnLast4: client.ssnLast4 ?? '',
            street: client.address?.street ?? '',
            city: client.address?.city ?? '',
            state: client.address?.state ?? '',
            zipCode: client.address?.zipCode ?? '',
            loanNumber: client.loanNumber ?? '',
            lender: client.lender ?? '',
          }
        : {},
    );
    this.formError.set(null);
    this.dialog().nativeElement.showModal();
  }

  close(): void {
    this.dialog().nativeElement.close();
  }

  /** Message to show under a field once the user interacted with it; null when there is nothing to say. */
  errorFor(field: ClientField): string | null {
    const {errors, touched, dirty} = this.form.controls[field];
    if (!errors || !(touched || dirty)) {
      return null;
    }
    if (errors['server']) {
      return errors['server'];
    }
    if (errors['required']) {
      return `${LABELS[field]} is required.`;
    }
    if (errors['maxlength']) {
      return `Use ${errors['maxlength'].requiredLength} characters or fewer.`;
    }
    return INVALID[field] ?? 'Check this value.';
  }

  save(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const request: ClientRequest = {
      firstName: value.firstName.trim(),
      lastName: value.lastName.trim(),
      email: value.email.trim().toLowerCase(),
      // Non-null: phoneValidator passed.
      phone: normalizePhone(value.phone)!,
      ssnLast4: value.ssnLast4,
      address: {
        street: value.street.trim(),
        city: value.city.trim(),
        state: value.state.trim().toUpperCase(),
        zipCode: value.zipCode.trim(),
      },
      loanNumber: value.loanNumber.trim() || null,
      lender: value.lender.trim() || null,
    };
    const editing = this.editing();

    this.saving.set(true);
    (editing ? this.clientService.update(editing.id, request) : this.clientService.create(request))
      .pipe(
        finalize(() => this.saving.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: client => {
          this.close();
          this.saved.emit(client);
        },
        error: (err: HttpErrorResponse) => this.handleSaveError(err),
      });
  }

  private handleSaveError(err: HttpErrorResponse): void {
    if (err.status === 409 && apiErrorCode(err) === 'CLIENT_EMAIL_TAKEN') {
      this.form.controls.email.setErrors({taken: true});
      this.form.controls.email.markAsTouched();
      return;
    }
    if (err.status === 400 && this.applyFieldErrors(err)) {
      return;
    }
    this.formError.set(
      err.status === 400 ? 'Please check the details and try again.' : 'Something went wrong. Please try again.',
    );
  }

  /** Shows the API's per-field validation messages under each input. */
  private applyFieldErrors(err: HttpErrorResponse): boolean {
    let applied = false;
    for (const [path, message] of Object.entries<string>(err.error?.errors ?? {})) {
      // The address is nested in the request but flat in the form.
      const field = path.replace(/^address\./, '');
      if (field in this.form.controls) {
        const control = this.form.controls[field as ClientField];
        control.setErrors({...control.errors, server: message});
        control.markAsTouched();
        applied = true;
      }
    }
    return applied;
  }
}
