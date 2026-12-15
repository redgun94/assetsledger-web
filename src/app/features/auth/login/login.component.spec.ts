import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';

import { LoginComponent, safeReturnUrl } from './login.component';
import { environment } from '../../../../environments/environment';

describe('safeReturnUrl', () => {
  it('accepts in-app paths', () => {
    expect(safeReturnUrl('/clients')).toBe('/clients');
    expect(safeReturnUrl('/clients/42?tab=assets')).toBe('/clients/42?tab=assets');
  });

  it('rejects missing, external and protocol-relative URLs', () => {
    expect(safeReturnUrl(null)).toBeNull();
    expect(safeReturnUrl('')).toBeNull();
    expect(safeReturnUrl('https://evil.com')).toBeNull();
    expect(safeReturnUrl('//evil.com')).toBeNull();
    expect(safeReturnUrl('/\\evil.com')).toBeNull();
    expect(safeReturnUrl('javascript:alert(1)')).toBeNull();
  });
});

describe('LoginComponent', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;
  let httpMock: HttpTestingController;
  let navigate: jasmine.Spy;
  let returnUrl: string | null;

  const submit = (remember = false) => {
    component.form.setValue({ email: 'a@b.com', password: 'secret', remember });
    component.onSubmit();
    return httpMock.expectOne(`${environment.apiUrl}/auth/login`);
  };

  beforeEach(async () => {
    returnUrl = null;
    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { get queryParamMap() { return convertToParamMap(returnUrl ? { returnUrl } : {}); } } },
        },
      ],
    })
    .compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    navigate = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('does not send the remember flag to the API', () => {
    const req = submit(true);
    expect(req.request.body).toEqual({ email: 'a@b.com', password: 'secret' });
    req.flush({ accessToken: 'abc', tokenType: 'Bearer', expiresIn: 3600, accountStatus: 'ACTIVE' });
    expect(localStorage.getItem('assetsledger.token')).toBe('abc');
  });

  it('ignores an external returnUrl', () => {
    returnUrl = 'https://evil.com';
    submit().flush({ accessToken: 'abc', tokenType: 'Bearer', expiresIn: 3600, accountStatus: 'ACTIVE' });
    expect(navigate).toHaveBeenCalledWith('/clients');
  });

  it('follows an in-app returnUrl', () => {
    returnUrl = '/clients/42';
    submit().flush({ accessToken: 'abc', tokenType: 'Bearer', expiresIn: 3600, accountStatus: 'ACTIVE' });
    expect(navigate).toHaveBeenCalledWith('/clients/42');
  });

  it('shows different messages for 401 and 400', () => {
    submit().flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(component.serverError()).toBe('Incorrect email or password.');

    submit().flush({}, { status: 400, statusText: 'Bad Request' });
    expect(component.serverError()).toBe('Please enter a valid email and password.');
  });
});
