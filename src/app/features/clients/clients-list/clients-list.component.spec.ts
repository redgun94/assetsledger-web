import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { ClientsListComponent } from './clients-list.component';
import { Client } from '../models';
import { environment } from '../../../../environments/environment';

const url = `${environment.apiUrl}/me/clients`;

const client = (overrides: Partial<Client>): Client => ({
  id: crypto.randomUUID(),
  email: 'client@example.com',
  firstName: 'Ana',
  lastName: 'Ortiz',
  phone: '3055551234',
  serviceStatus: 'NO_ACTION',
  createdAt: '2026-12-01T10:00:00',
  ssnLast4: '1234',
  address: { street: '200 S Biscayne Blvd', city: 'Miami', state: 'FL', zipCode: '33131' },
  loanNumber: 'LN-20458',
  lender: null,
  deletedAt: null,
  ...overrides,
});

describe('ClientsListComponent', () => {
  let component: ClientsListComponent;
  let fixture: ComponentFixture<ClientsListComponent>;
  let httpMock: HttpTestingController;

  const el = () => fixture.nativeElement as HTMLElement;
  const rows = () => Array.from(el().querySelectorAll('tbody tr'));

  const loadWith = (clients: Client[]) => {
    httpMock.expectOne(url).flush(clients);
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ClientsListComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(ClientsListComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpMock.verify());

  it('links each client to its detail page', () => {
    const c = client({ id: 'abc-123' });
    loadWith([c]);
    expect(rows()[0].querySelector('a')?.getAttribute('href')).toBe('/clients/abc-123');
  });

  it('lists clients newest first with their status', () => {
    loadWith([
      client({ firstName: 'Old', createdAt: '2026-11-01T10:00:00', serviceStatus: 'VERIFIED' }),
      client({ firstName: 'New', createdAt: '2026-12-10T10:00:00', serviceStatus: 'NEEDS_REVIEW' }),
    ]);

    expect(rows().length).toBe(2);
    expect(rows()[0].textContent).toContain('New Ortiz');
    expect(rows()[0].textContent).toContain('Needs review');
    expect(rows()[0].textContent).toContain('(305) 555-1234');
    expect(rows()[1].textContent).toContain('Verified');
  });

  it('counts clients per status in the summary cards', () => {
    loadWith([
      client({ serviceStatus: 'LINK_SENT' }),
      client({ serviceStatus: 'LINK_SENT' }),
      client({ serviceStatus: 'NEEDS_REVIEW' }),
      client({ serviceStatus: 'VERIFIED' }),
      client({ serviceStatus: 'LINK_EXPIRED' }),
    ]);

    const values = Array.from(el().querySelectorAll('.stat__value')).map(v => v.textContent?.trim());
    expect(values).toEqual(['2', '1', '1']);
  });

  it('shows deactivated clients only when asked, without counting them', () => {
    const active = client({ firstName: 'Active', serviceStatus: 'VERIFIED' });
    const gone = client({ firstName: 'Gone', serviceStatus: 'VERIFIED', deletedAt: '2026-12-15T10:00:00' });
    loadWith([active]);

    const check = el().querySelector<HTMLInputElement>('.header__check input')!;
    check.click();
    httpMock.expectOne(`${url}?includeDeactivated=true`).flush([active, gone]);
    fixture.detectChanges();

    expect(rows().length).toBe(2);
    expect(rows().find(r => r.textContent?.includes('Gone'))?.textContent).toContain('Deactivated');
    expect(component.counts().verified).toBe(1);

    check.click();
    loadWith([active]);
    expect(rows().length).toBe(1);
  });

  it('ignores an older response after toggling again', () => {
    loadWith([]);
    component.onShowDeactivated(true);
    const older = httpMock.expectOne(`${url}?includeDeactivated=true`);
    component.onShowDeactivated(false);
    expect(older.cancelled).toBeTrue();
    loadWith([]);
  });

  it('filters by name, ignoring case and accents', () => {
    loadWith([client({ firstName: 'José', lastName: 'Pérez' }), client({ firstName: 'Ana', lastName: 'Ortiz' })]);

    component.onSearch('jose pe');
    fixture.detectChanges();
    expect(rows().length).toBe(1);
    expect(rows()[0].textContent).toContain('José Pérez');

    component.onSearch('zzz');
    fixture.detectChanges();
    expect(el().textContent).toContain('No clients match "zzz"');
  });

  it('shows an empty state when there are no clients', () => {
    loadWith([]);
    expect(el().textContent).toContain('No clients yet.');
  });

  it('offers a retry when loading fails', () => {
    httpMock.expectOne(url).flush({}, { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    expect(el().textContent).toContain("Couldn't load your clients.");

    (el().querySelector('.state .link') as HTMLButtonElement).click();
    loadWith([client({})]);
    expect(rows().length).toBe(1);
  });

  it('adds a new client to the top of the list', () => {
    loadWith([client({ firstName: 'Old' })]);
    (el().querySelector('.header .btn--primary') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el().querySelector('dialog')!.open).toBeTrue();

    component.clientDialog().form.setValue({
      firstName: 'Daniela', lastName: 'Ortiz', email: 'daniela@example.com', phone: '3055559876', ssnLast4: '1234',
      street: '1 Main St', city: 'Miami', state: 'FL', zipCode: '33131', loanNumber: '', lender: '',
    });
    component.clientDialog().save();
    httpMock.expectOne({ method: 'POST', url }).flush(client({ firstName: 'Daniela' }));
    fixture.detectChanges();

    expect(rows().length).toBe(2);
    expect(rows()[0].textContent).toContain('Daniela Ortiz');
    expect(el().querySelector('dialog')!.open).toBeFalse();
  });
});
