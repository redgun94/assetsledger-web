import {ChangeDetectionStrategy, Component, computed, inject, input, signal} from '@angular/core';
import {toObservable, toSignal} from '@angular/core/rxjs-interop';
import {HttpErrorResponse} from '@angular/common/http';
import {RouterLink} from '@angular/router';
import {catchError, map, of, startWith, switchMap} from 'rxjs';
import {formatPhone} from '../../../shared/phone';
import {StatusBadgeComponent} from '../../../shared/status-badge.component';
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
  imports: [RouterLink, StatusBadgeComponent],
  templateUrl: './client-detail.component.html',
  styleUrl: './client-detail.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientDetailComponent {
  private readonly clientService = inject(ClientService);

  /** Bound from the `:id` route param. */
  readonly id = input.required<string>();

  /** Bumped by "Try again" to fetch the same id again. */
  private readonly reloads = signal(0);
  private readonly request = computed(() => ({id: this.id(), reload: this.reloads()}));

  readonly state = toSignal(
    toObservable(this.request).pipe(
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
    return state.kind === 'done' ? state.client : null;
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
}
