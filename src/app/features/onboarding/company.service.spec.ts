import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { CompanyService } from './company.service';
import { environment } from '../../../environments/environment';

describe('CompanyService', () => {
  let service: CompanyService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CompanyService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('searches companies by name', () => {
    service.searchByName('acme').subscribe();

    const req = httpMock.expectOne(r => r.url === `${environment.apiUrl}/companies`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('name')).toBe('acme');
    req.flush([]);
  });
});
