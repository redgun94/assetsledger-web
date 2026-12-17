import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { ClientFormDialogComponent } from './client-form-dialog.component';
import { Client } from '../models';
import { environment } from '../../../../environments/environment';

const url = `${environment.apiUrl}/me/clients`;

const CLIENT: Client = {
  id: 'abc-123',
  email: 'ana@example.com',
  firstName: 'Ana',
  lastName: 'Ortiz',
  phone: '3055551234',
  serviceStatus: 'LINK_SENT',
  createdAt: '2026-12-14T09:05:00',
};

describe('ClientFormDialogComponent', () => {
  let component: ClientFormDialogComponent;
  let fixture: ComponentFixture<ClientFormDialogComponent>;
  let httpMock: HttpTestingController;
  let saved: Client[];

  const el = () => fixture.nativeElement as HTMLElement;
  const isOpen = () => el().querySelector('dialog')!.open;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ClientFormDialogComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(ClientFormDialogComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    saved = [];
    component.saved.subscribe(client => saved.push(client));
    fixture.detectChanges();
  });

  afterEach(() => httpMock.verify());

  describe('new client', () => {
    beforeEach(() => {
      component.open();
      component.form.setValue({
        firstName: ' Daniela ',
        lastName: 'Ortiz',
        email: 'Daniela@Example.com',
        phone: '+1 (305) 555-9876',
      });
      fixture.detectChanges();
    });

    it('creates the client with normalized data', () => {
      expect(el().textContent).toContain('New client');
      component.save();

      const req = httpMock.expectOne(url);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({
        firstName: 'Daniela',
        lastName: 'Ortiz',
        email: 'daniela@example.com',
        phone: '3055559876',
      });
      req.flush(CLIENT);

      expect(saved).toEqual([CLIENT]);
      expect(isOpen()).toBeFalse();
    });

    it('marks the email as taken on CLIENT_EMAIL_TAKEN', () => {
      component.save();
      httpMock.expectOne(url).flush(
        { status: 409, code: 'CLIENT_EMAIL_TAKEN' },
        { status: 409, statusText: 'Conflict' },
      );

      expect(component.form.controls.email.hasError('taken')).toBeTrue();
      expect(saved).toEqual([]);
      expect(isOpen()).toBeTrue();
    });

    it('does not call the API with an invalid phone', () => {
      component.form.controls.phone.setValue('123');
      component.save();
      httpMock.expectNone(url);
      expect(component.showError('phone', 'phone')).toBeTrue();
    });
  });

  it('edits an existing client starting from its current data', () => {
    component.open(CLIENT);
    fixture.detectChanges();
    expect(el().textContent).toContain('Edit client');
    expect(component.form.getRawValue()).toEqual({
      firstName: 'Ana',
      lastName: 'Ortiz',
      email: 'ana@example.com',
      phone: '(305) 555-1234',
    });

    component.form.controls.firstName.setValue('Anabel');
    component.save();

    const req = httpMock.expectOne(`${url}/abc-123`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({
      firstName: 'Anabel',
      lastName: 'Ortiz',
      email: 'ana@example.com',
      phone: '3055551234',
    });
    req.flush({ ...CLIENT, firstName: 'Anabel' });
    expect(saved[0].firstName).toBe('Anabel');
  });

  it('opens empty again after editing', () => {
    component.open(CLIENT);
    component.close();
    component.open();
    expect(component.form.getRawValue()).toEqual({ firstName: '', lastName: '', email: '', phone: '' });
  });
});
