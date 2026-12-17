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

type ClientField = keyof ClientRequest;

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
          }
        : {},
    );
    this.formError.set(null);
    this.dialog().nativeElement.showModal();
  }

  close(): void {
    this.dialog().nativeElement.close();
  }

  /** Field has an error and the user already interacted with it. */
  showError(field: ClientField, error: string): boolean {
    const control = this.form.controls[field];
    return control.hasError(error) && (control.touched || control.dirty);
  }

  serverErrorFor(field: ClientField): string | null {
    return this.form.controls[field].getError('server') ?? null;
  }

  save(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }

    const {firstName, lastName, email, phone} = this.form.getRawValue();
    const request: ClientRequest = {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim().toLowerCase(),
      // Non-null: phoneValidator passed.
      phone: normalizePhone(phone)!,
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
    for (const [field, message] of Object.entries<string>(err.error?.errors ?? {})) {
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
