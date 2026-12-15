import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';

import { ProfileFormComponent } from './profile-form.component';
import { Company } from '../onboarding.models';
import { environment } from '../../../../environments/environment';

describe('ProfileFormComponent', () => {
  let component: ProfileFormComponent;
  let fixture: ComponentFixture<ProfileFormComponent>;
  let httpMock: HttpTestingController;
  let navigate: jasmine.Spy;

  const company: Company = {
    name: 'Acme Lending',
    companyNmls: '999',
    companyType: 'LENDER',
    address: null,
  };

  const submitWith409 = (code: string | undefined) => {
    component.form.setValue({ officerType: 'LOAN_OFFICER', nmls: '123456', company });
    component.onSubmit();
    httpMock
      .expectOne(`${environment.apiUrl}/me/loan-officer`)
      .flush({ status: 409, detail: 'anything', code }, { status: 409, statusText: 'Conflict' });
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProfileFormComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    })
    .compileComponents();

    fixture = TestBed.createComponent(ProfileFormComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    navigate = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('requires NMLS only for loan officers', () => {
    const nmls = component.form.controls.nmls;
    expect(nmls.hasError('required')).toBeTrue();

    component.form.controls.officerType.setValue('ASSISTANT');
    expect(nmls.hasError('required')).toBeFalse();
    expect(component.nmlsRequired()).toBeFalse();
  });

  describe('adding a new company', () => {
    const companiesUrl = `${environment.apiUrl}/companies`;

    const fillCompany = (address: Partial<Record<'street' | 'city' | 'state' | 'zipCode', string>> = {}) =>
      component.companyForm.patchValue({ companyName: 'Nueva Hipoteca', nmls: '777', companyType: 'BROKER', ...address });

    it('opens the form prefilled with the searched text', () => {
      component.startAddCompany('Nueva Hipoteca');
      expect(component.addingCompany()).toBeTrue();
      expect(component.companyForm.controls.companyName.value).toBe('Nueva Hipoteca');
      expect(component.form.controls.company.value).toBeNull();
    });

    it('creates the company and selects it', () => {
      component.startAddCompany('Nueva Hipoteca');
      fillCompany({ street: '1 Main St', city: 'Miami', state: 'fl', zipCode: '33101' });
      component.saveCompany();

      const req = httpMock.expectOne(companiesUrl);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({
        nmls: '777',
        companyName: 'Nueva Hipoteca',
        companyType: 'BROKER',
        address: { street: '1 Main St', city: 'Miami', state: 'FL', zipCode: '33101' },
      });
      const created: Company = { name: 'Nueva Hipoteca', companyNmls: '777', companyType: 'BROKER', address: null };
      req.flush(created, { status: 201, statusText: 'Created' });

      expect(component.addingCompany()).toBeFalse();
      expect(component.form.controls.company.value).toEqual(created);
    });

    it('sends no address when all address fields are empty', () => {
      component.startAddCompany();
      fillCompany();
      component.saveCompany();
      const req = httpMock.expectOne(companiesUrl);
      expect(req.request.body.address).toBeNull();
      req.flush(company, { status: 201, statusText: 'Created' });
    });

    it('rejects a partial address without calling the API', () => {
      component.startAddCompany();
      fillCompany({ city: 'Miami' });
      component.saveCompany();
      expect(component.companyForm.hasError('addressIncomplete')).toBeTrue();
      httpMock.expectNone(companiesUrl);
    });

    it('selects the existing company on COMPANY_ALREADY_EXISTS', () => {
      component.startAddCompany();
      fillCompany();
      component.saveCompany();
      httpMock.expectOne(companiesUrl).flush(
        { status: 409, code: 'COMPANY_ALREADY_EXISTS', existingCompany: company },
        { status: 409, statusText: 'Conflict' },
      );

      expect(component.addingCompany()).toBeFalse();
      expect(component.form.controls.company.value).toEqual(company);
      expect(component.companyNotice()).toContain('already exists');
    });

    it('shows API field errors on the new-company inputs', () => {
      component.startAddCompany();
      fillCompany();
      component.saveCompany();
      httpMock.expectOne(companiesUrl).flush(
        { status: 400, errors: { companyName: 'size must be between 0 and 64' } },
        { status: 400, statusText: 'Bad Request' },
      );

      expect(component.addingCompany()).toBeTrue();
      expect(component.companyServerError('companyName')).toBe('size must be between 0 and 64');
    });

    it('does not submit the profile while the new-company form is open', () => {
      component.form.setValue({ officerType: 'LOAN_OFFICER', nmls: '123456', company });
      component.startAddCompany();
      component.onSubmit();
      httpMock.expectNone(`${environment.apiUrl}/me/loan-officer`);
      expect(component.companyError()).toContain('Add the new company');
    });
  });

  it('marks the NMLS as taken on NMLS_TAKEN', () => {
    submitWith409('NMLS_TAKEN');
    expect(component.form.controls.nmls.hasError('taken')).toBeTrue();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('finishes onboarding on PROFILE_ALREADY_COMPLETED', () => {
    submitWith409('PROFILE_ALREADY_COMPLETED');
    expect(navigate).toHaveBeenCalledWith('/clients');
  });

  it('shows a generic error on an unknown 409', () => {
    submitWith409(undefined);
    expect(component.serverError()).toBe('Something went wrong. Please try again.');
    expect(component.form.controls.nmls.hasError('taken')).toBeFalse();
    expect(navigate).not.toHaveBeenCalled();
  });
});
