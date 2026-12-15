import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { RegisterComponent } from './register.component';
import { environment } from '../../../../environments/environment';

describe('RegisterComponent', () => {
  let component: RegisterComponent;
  let fixture: ComponentFixture<RegisterComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RegisterComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    })
    .compileComponents();

    fixture = TestBed.createComponent(RegisterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('on a 400 from the API', () => {
    let httpMock: HttpTestingController;

    const submitWith400 = (body: object) => {
      httpMock = TestBed.inject(HttpTestingController);
      component.form.setValue({
        firstName: 'Daniela',
        lastName: 'Ortiz',
        email: 'daniela@example.com',
        phone: '(305) 555-1234',
        password: 'a-long-password',
        confirmPassword: 'a-long-password',
        acceptTerms: true,
      });
      component.onSubmit();
      httpMock
        .expectOne(`${environment.apiUrl}/auth/register`)
        .flush(body, { status: 400, statusText: 'Bad Request' });
      fixture.detectChanges();
    };

    afterEach(() => httpMock.verify());

    it('shows each field error under its input', () => {
      submitWith400({ errors: { name: 'size must be between 2 and 64', email: 'must be a well-formed email address' } });

      expect(component.serverErrorFor('firstName')).toBe('size must be between 2 and 64');
      expect(component.serverErrorFor('email')).toBe('must be a well-formed email address');
      expect(component.serverError()).toBeNull();
      const text = (fixture.nativeElement as HTMLElement).querySelector('#email-error')?.textContent;
      expect(text).toContain('must be a well-formed email address');
    });

    it('clears a field error when the user edits that field', () => {
      submitWith400({ errors: { email: 'must be a well-formed email address' } });

      component.form.controls.email.setValue('daniela@company.com');
      expect(component.serverErrorFor('email')).toBeNull();
    });

    it('falls back to a general message when no field matches', () => {
      submitWith400({ errors: { unknown: 'bad' } });
      expect(component.serverError()).toBe('Please check your details and try again.');
    });
  });
});
