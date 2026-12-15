import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {HttpErrorResponse} from '@angular/common/http';
import {NonNullableFormBuilder, ReactiveFormsModule, Validators} from '@angular/forms';
import {finalize} from 'rxjs';
import {apiErrorCode} from '../../../shared/api-error';
import {normalizePhone, phoneValidator} from '../../../shared/phone';
import {RelativeDayPipe} from '../../../shared/relative-day.pipe';
import {StatusBadgeComponent} from '../../../shared/status-badge.component';
import {ClientService} from '../client.service';
import {Client, ClientRequest} from '../models';

type LoadState = 'loading' | 'done' | 'error';
type ClientField = keyof ClientRequest;

/** Formats the stored 10 digits as "(305) 555-1234". */
export function formatPhone(phone: string): string {
  return /^\d{10}$/.test(phone) ? `(${phone.slice(0, 3)}) ${phone.slice(3, 6)}-${phone.slice(6)}` : phone;
}

/** Lowercase, without accents, so "jose" finds "José". */
function normalizeSearch(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

@Component({
  selector: 'app-clients-list',
  imports: [ReactiveFormsModule, RelativeDayPipe, StatusBadgeComponent],
  templateUrl: './clients-list.component.html',
  styleUrl: './clients-list.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientsListComponent {
  private readonly clientService = inject(ClientService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('newClientDialog');

  readonly formatPhone = formatPhone;

  // List
  readonly clients = signal<Client[]>([]);
  readonly loadState = signal<LoadState>('loading');
  readonly query = signal('');

  readonly visibleClients = computed(() => {
    const q = normalizeSearch(this.query());
    const clients = this.clients();
    return q ? clients.filter(c => normalizeSearch(`${c.firstName} ${c.lastName}`).includes(q)) : clients;
  });

  readonly counts = computed(() => {
    const count = (status: Client['serviceStatus']) => this.clients().filter(c => c.serviceStatus === status).length;
    return {waiting: count('LINK_SENT'), review: count('NEEDS_REVIEW'), verified: count('VERIFIED')};
  });

  // New client dialog
  readonly form = inject(NonNullableFormBuilder).group({
    firstName: ['', [Validators.required, Validators.maxLength(120)]],
    lastName: ['', [Validators.required, Validators.maxLength(150)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
    phone: ['', [Validators.required, phoneValidator]],
  });
  readonly saving = signal(false);
  readonly formError = signal<string | null>(null);

  constructor() {
    this.load();
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.formError.set(null));
  }

  load(): void {
    this.loadState.set('loading');
    this.clientService
      .list()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: clients => {
          // Newest first.
          this.clients.set([...clients].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
          this.loadState.set('done');
        },
        error: () => this.loadState.set('error'),
      });
  }

  onSearch(value: string): void {
    this.query.set(value);
  }

  /** Field has an error and the user already interacted with it. */
  showError(field: ClientField, error: string): boolean {
    const control = this.form.controls[field];
    return control.hasError(error) && (control.touched || control.dirty);
  }

  serverErrorFor(field: ClientField): string | null {
    return this.form.controls[field].getError('server') ?? null;
  }

  openNewClient(): void {
    this.form.reset();
    this.formError.set(null);
    this.dialog().nativeElement.showModal();
  }

  closeNewClient(): void {
    this.dialog().nativeElement.close();
  }

  saveClient(): void {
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

    this.saving.set(true);
    this.clientService
      .create(request)
      .pipe(
        finalize(() => this.saving.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: client => {
          this.clients.update(list => [client, ...list]);
          this.closeNewClient();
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
