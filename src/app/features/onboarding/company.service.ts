import {inject, Injectable} from '@angular/core';
import {HttpClient, HttpParams} from '@angular/common/http';
import {Observable} from 'rxjs';
import {environment} from '../../../environments/environment';
import {Company, CompanyRequest} from './onboarding.models';

/** Company lookup (/companies). Requires an authenticated user. */
@Injectable({
  providedIn: 'root',
})
export class CompanyService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/companies`;

  /** Case-insensitive "contains" search by company name. */
  searchByName(name: string): Observable<Company[]> {
    return this.http.get<Company[]>(this.apiUrl, {params: new HttpParams().set('name', name)});
  }

  /** 409 COMPANY_ALREADY_EXISTS carries the existing company in `existingCompany`. */
  create(request: CompanyRequest): Observable<Company> {
    return this.http.post<Company>(this.apiUrl, request);
  }
}
