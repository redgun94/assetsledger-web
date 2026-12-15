import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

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
});
