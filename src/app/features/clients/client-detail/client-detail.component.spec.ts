import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';

import { ClientDetailComponent } from './client-detail.component';
import { Client } from '../models';
import { environment } from '../../../../environments/environment';

const CLIENT: Client = {
  id: 'abc-123',
  email: 'ana@example.com',
  firstName: 'Ana',
  lastName: 'Ortiz',
  phone: '3055551234',
  serviceStatus: 'LINK_SENT',
  createdAt: '2026-12-14T09:05:00',
  ssnLast4: '1234',
  address: { street: '200 S Biscayne Blvd', city: 'Miami', state: 'FL', zipCode: '33131' },
  loanNumber: 'LN-20458',
  lender: null,
  deletedAt: null,
};

describe('ClientDetailComponent', () => {
  let fixture: ComponentFixture<ClientDetailComponent>;
  let httpMock: HttpTestingController;

  const url = `${environment.apiUrl}/me/clients/abc-123`;
  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ClientDetailComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(ClientDetailComponent);
    httpMock = TestBed.inject(HttpTestingController);
    fixture.componentRef.setInput('id', 'abc-123');
    fixture.detectChanges();
  });

  afterEach(() => httpMock.verify());

  it('shows the client header, contact and status', () => {
    expect(text()).toContain('Loading client');
    httpMock.expectOne(url).flush(CLIENT);
    fixture.detectChanges();

    expect(text()).toContain('Ana Ortiz');
    expect(text()).toContain('ana@example.com · (305) 555-1234');
    expect(text()).toContain('Link sent');
    expect(text()).toContain('Client added');
    expect(text()).toContain('12/14 · 09:05');
  });

  it('shows empty states for sections without data and disables report actions', () => {
    httpMock.expectOne(url).flush(CLIENT);
    fixture.detectChanges();

    expect(text()).toContain("Fund totals aren't available yet.");
    expect(text()).toContain("Account details aren't available yet.");
    expect(text()).toContain("Deposit details aren't available yet.");
    const disabled = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button:disabled'))
      .map(b => b.textContent?.trim());
    expect(disabled).toEqual(['Refresh report', 'Download PDF', 'Send new link']);
  });

  it('describes the bank connection from the client status', () => {
    httpMock.expectOne(url).flush({ ...CLIENT, serviceStatus: 'NEEDS_REVIEW' });
    fixture.detectChanges();
    expect(text()).toContain('Connected');
    expect(text()).toContain('authorized read-only access');
  });

  it('shows the client details with the SSN masked', () => {
    httpMock.expectOne(url).flush(CLIENT);
    fixture.detectChanges();
    expect(text()).toContain('•••-••-1234');
    expect(text()).toContain('200 S Biscayne Blvd');
    expect(text()).toContain('Miami, FL 33131');
    expect(text()).toContain('LN-20458');
  });

  it('shows a deactivated client as read-only', () => {
    httpMock.expectOne(url).flush({ ...CLIENT, deletedAt: '2026-12-15T10:30:00' });
    fixture.detectChanges();
    expect(text()).toContain('Client deactivated');
    expect(text()).toContain('12/15 · 10:30');
    const actions = (fixture.nativeElement as HTMLElement).querySelector('.header__actions')!.textContent;
    expect(actions).not.toContain('Edit');
    expect(actions).not.toContain('Deactivate');
  });

  it('shows not found on 404', () => {
    httpMock.expectOne(url).flush({}, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(text()).toContain('Client not found.');
  });

  it('retries after an error', () => {
    httpMock.expectOne(url).flush({}, { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    expect(text()).toContain("Couldn't load this client.");

    ((fixture.nativeElement as HTMLElement).querySelector('.page-state .link') as HTMLButtonElement).click();
    fixture.detectChanges();
    httpMock.expectOne(url).flush(CLIENT);
    fixture.detectChanges();
    expect(text()).toContain('Ana Ortiz');
  });

  describe('actions', () => {
    const button = (label: string, within = '.header') =>
      Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(`${within} button`))
        .find(b => b.textContent?.trim() === label)!;
    let navigate: jasmine.Spy;

    beforeEach(() => {
      navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
      httpMock.expectOne(url).flush(CLIENT);
      fixture.detectChanges();
    });

    it('shows the edited data without loading again', () => {
      button('Edit').click();
      fixture.detectChanges();
      button('Save changes', 'dialog').click();
      httpMock.expectOne({ method: 'PUT', url }).flush({ ...CLIENT, firstName: 'Anabel' });
      fixture.detectChanges();

      expect((fixture.nativeElement as HTMLElement).querySelector('h1')?.textContent).toBe('Anabel Ortiz');
    });

    it('asks for confirmation, then deactivates and goes back to the list', () => {
      button('Deactivate').click();
      httpMock.expectNone({ method: 'DELETE', url });

      button('Deactivate', 'dialog').click();
      httpMock.expectOne({ method: 'DELETE', url }).flush(null, { status: 204, statusText: 'No Content' });
      expect(navigate).toHaveBeenCalledOnceWith(['/clients']);
    });

    it('stays on the page with an error when deactivating fails', () => {
      button('Deactivate').click();
      button('Deactivate', 'dialog').click();
      httpMock.expectOne({ method: 'DELETE', url }).flush({}, { status: 500, statusText: 'Error' });
      fixture.detectChanges();

      expect(text()).toContain('Something went wrong.');
      expect(navigate).not.toHaveBeenCalled();
    });

    it('goes back to the list when the client was already deactivated', () => {
      button('Deactivate').click();
      button('Deactivate', 'dialog').click();
      httpMock.expectOne({ method: 'DELETE', url }).flush({}, { status: 404, statusText: 'Not Found' });
      expect(navigate).toHaveBeenCalledOnceWith(['/clients']);
    });
  });
});
