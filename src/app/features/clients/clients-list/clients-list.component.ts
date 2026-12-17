import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {RouterLink} from '@angular/router';
import {Subscription} from 'rxjs';
import {formatPhone} from '../../../shared/phone';
import {RelativeDayPipe} from '../../../shared/relative-day.pipe';
import {StatusBadgeComponent} from '../../../shared/status-badge.component';
import {ClientFormDialogComponent} from '../client-form-dialog/client-form-dialog.component';
import {ClientService} from '../client.service';
import {Client} from '../models';

type LoadState = 'loading' | 'done' | 'error';

/** Lowercase, without accents, so "jose" finds "José". */
function normalizeSearch(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

@Component({
  selector: 'app-clients-list',
  imports: [ClientFormDialogComponent, RouterLink, RelativeDayPipe, StatusBadgeComponent],
  templateUrl: './clients-list.component.html',
  styleUrl: './clients-list.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientsListComponent {
  private readonly clientService = inject(ClientService);
  private readonly destroyRef = inject(DestroyRef);
  readonly clientDialog = viewChild.required(ClientFormDialogComponent);

  readonly formatPhone = formatPhone;

  // List
  readonly clients = signal<Client[]>([]);
  readonly loadState = signal<LoadState>('loading');
  readonly query = signal('');
  readonly showDeactivated = signal(false);
  private loading?: Subscription;

  readonly visibleClients = computed(() => {
    const q = normalizeSearch(this.query());
    const clients = this.clients();
    return q ? clients.filter(c => normalizeSearch(`${c.firstName} ${c.lastName}`).includes(q)) : clients;
  });

  readonly counts = computed(() => {
    const count = (status: Client['serviceStatus']) => this.clients().filter(c => !c.deletedAt && c.serviceStatus === status).length;
    return {waiting: count('LINK_SENT'), review: count('NEEDS_REVIEW'), verified: count('VERIFIED')};
  });

  constructor() {
    this.load();
  }

  load(): void {
    // Toggling quickly must not let an older response win.
    this.loading?.unsubscribe();
    this.loadState.set('loading');
    this.loading = this.clientService
      .list(this.showDeactivated())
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

  onShowDeactivated(show: boolean): void {
    this.showDeactivated.set(show);
    this.load();
  }

  onSearch(value: string): void {
    this.query.set(value);
  }

  onClientAdded(client: Client): void {
    this.clients.update(list => [client, ...list]);
  }
}
