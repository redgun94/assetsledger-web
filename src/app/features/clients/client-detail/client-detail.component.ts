import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import {takeUntilDestroyed, toObservable, toSignal} from '@angular/core/rxjs-interop';
import {HttpErrorResponse} from '@angular/common/http';
import {Router, RouterLink} from '@angular/router';
import {catchError, finalize, map, of, startWith, switchMap, tap} from 'rxjs';
import {formatPhone} from '../../../shared/phone';
import {StatusBadgeComponent} from '../../../shared/status-badge.component';
import {ClientFormDialogComponent} from '../client-form-dialog/client-form-dialog.component';
import {ClientService} from '../client.service';
import {Client, ServiceStatus} from '../models';

type DetailState =
  | {kind: 'loading'}
  | {kind: 'notFound'}
  | {kind: 'error'}
  | {kind: 'done'; client: Client};

type Tone = 'info' | 'success' | 'neutral';

/** What the "Bank connection" card can say from the client's status alone. */
const CONNECTION: Record<ServiceStatus, {label: string; tone: Tone; text: string}> = {
  NO_ACTION: {
    label: 'Not connected',
    tone: 'neutral',
    text: 'No verification link has been sent to this client yet.',
  },
  LINK_SENT: {
    label: 'Waiting on client',
    tone: 'info',
    text: 'A verification link was sent. The client has not connected their bank yet.',
  },
  LINK_EXPIRED: {
    label: 'Link expired',
    tone: 'neutral',
    text: 'The verification link expired before the client connected their bank.',
  },
  NEEDS_REVIEW: {
    label: 'Connected',
    tone: 'success',
    text: 'The client authorized read-only access to their bank.',
  },
  VERIFIED: {
    label: 'Connected',
    tone: 'success',
    text: 'The client authorized read-only access to their bank.',
  },
};

/** "12/14 · 22:46" from the API's zone-less LocalDateTime (read as local time). */
function formatStamp(value: string): string {
  const date = new Date(value);
  const day = date.toLocaleDateString('en-US', {month: '2-digit', day: '2-digit'});
  const time = date.toLocaleTimeString('en-US', {hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
  return `${day} · ${time}`;
}

/**
 * Client verification detail (utils/Detalle de cliente).
 * Funds, accounts, flagged deposits and report actions have no API yet: their sections
 * are laid out as in the design and show empty states until the backend provides them.
 */
@Component({
  selector: 'app-client-detail',
  imports: [ClientFormDialogComponent, RouterLink, StatusBadgeComponent],
  templateUrl: './client-detail.component.html',
  styleUrl: './client-detail.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientDetailComponent {
  private readonly clientService = inject(ClientService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly deactivateDialog = viewChild.required<ElementRef<HTMLDialogElement>>('deactivateDialog');

  /** Bound from the `:id` route param. */
  readonly id = input.required<string>();

  /** Bumped by "Try again" to fetch the same id again. */
  private readonly reloads = signal(0);
  private readonly request = computed(() => ({id: this.id(), reload: this.reloads()}));

  /** Result of the last edit, shown instead of the loaded client without fetching again. */
  private readonly edited = signal<Client | null>(null);

  readonly deactivating = signal(false);
  readonly deactivateError = signal(false);

  readonly state = toSignal(
    toObservable(this.request).pipe(
      tap(() => this.edited.set(null)),
      switchMap(({id}) =>
        this.clientService.get(id).pipe(
          map((client): DetailState => ({kind: 'done', client})),
          catchError((err: HttpErrorResponse) =>
            of<DetailState>(err.status === 404 ? {kind: 'notFound'} : {kind: 'error'}),
          ),
          startWith<DetailState>({kind: 'loading'}),
        ),
      ),
    ),
    {initialValue: {kind: 'loading'} as DetailState},
  );

  readonly client = computed(() => {
    const state = this.state();
    return state.kind === 'done' ? (this.edited() ?? state.client) : null;
  });

  readonly connection = computed(() => {
    const client = this.client();
    return client ? CONNECTION[client.serviceStatus] : null;
  });

  readonly formatPhone = formatPhone;
  readonly formatStamp = formatStamp;

  reload(): void {
    this.reloads.update(n => n + 1);
  }

  onEdited(client: Client): void {
    this.edited.set(client);
  }

  openDeactivate(): void {
    this.deactivateError.set(false);
    this.deactivateDialog().nativeElement.showModal();
  }

  closeDeactivate(): void {
    this.deactivateDialog().nativeElement.close();
  }

  deactivate(): void {
    if (this.deactivating()) {
      return;
    }
    this.deactivating.set(true);
    this.deactivateError.set(false);
    this.clientService
      .deactivate(this.id())
      .pipe(
        finalize(() => this.deactivating.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => this.leave(),
        error: (err: HttpErrorResponse) => {
          // 404: already deactivated, e.g. from another tab.
          if (err.status === 404) {
            this.leave();
          } else {
            this.deactivateError.set(true);
          }
        },
      });
  }

  private leave(): void {
    this.closeDeactivate();
    this.router.navigate(['/clients']);
  }
}
