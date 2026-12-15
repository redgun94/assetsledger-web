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
