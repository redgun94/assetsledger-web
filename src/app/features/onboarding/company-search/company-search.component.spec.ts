import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { CompanySearchComponent } from './company-search.component';
import { Company } from '../onboarding.models';

const ACME: Company = {
  name: 'Acme Lending',
  companyNmls: '12345',
  companyType: 'LENDER',
  address: { street: '1 Main St', city: 'Austin', state: 'TX', zipCode: '78701' },
};

describe('CompanySearchComponent', () => {
  let component: CompanySearchComponent;
  let fixture: ComponentFixture<CompanySearchComponent>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CompanySearchComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    })
    .compileComponents();

    fixture = TestBed.createComponent(CompanySearchComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpMock.verify());

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('does not search with fewer than 2 characters', fakeAsync(() => {
    component.onInput('a');
    tick(300);
    httpMock.expectNone(() => true);
  }));

  it('searches after debounce and emits the selected company', fakeAsync(() => {
    const onChange = jasmine.createSpy('onChange');
    component.registerOnChange(onChange);

    component.onInput('acme');
    tick(300);
    httpMock.expectOne(r => r.params.get('name') === 'acme').flush([ACME]);

    expect(component.results()).toEqual([ACME]);
    expect(component.status()).toBe('done');

    component.select(ACME);
    expect(onChange).toHaveBeenCalledWith(ACME);
    expect(component.query()).toBe('Acme Lending');
  }));

  it('offers to add the searched text as a new company when nothing matches', fakeAsync(() => {
    const emitted: string[] = [];
    component.addCompany.subscribe(name => emitted.push(name));

    component.onInput('  Nueva Hipoteca ');
    tick(300);
    httpMock.expectOne(req => req.url.endsWith('/companies')).flush([]);
    fixture.detectChanges();

    const add = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.combo__add');
    expect(add?.textContent).toContain('Add "Nueva Hipoteca" as a new company');
    add!.click();

    expect(emitted).toEqual(['Nueva Hipoteca']);
    expect(component.open()).toBeFalse();
  }));

  it('clears the selection when the text is edited', () => {
    const onChange = jasmine.createSpy('onChange');
    component.registerOnChange(onChange);
    component.writeValue(ACME);

    component.onInput('Acme');
    expect(component.selected()).toBeNull();
    expect(onChange).toHaveBeenCalledWith(null);
  });
});
