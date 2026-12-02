import {inject, Injectable} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {Observable} from 'rxjs';
import {environment} from '../../../environments/environment';
import {LoanOfficerRequest, LoanOfficerResponse} from './onboarding.models';

/** Loan officer profile of the signed-in user (/me/loan-officer). The JWT identifies the user. */
@Injectable({
  providedIn: 'root',
})
export class LoanOfficerService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/me/loan-officer`;

  /** 404 means the user has not completed onboarding yet. */
  getMine(): Observable<LoanOfficerResponse> {
    return this.http.get<LoanOfficerResponse>(this.apiUrl);
  }

  createMine(request: LoanOfficerRequest): Observable<LoanOfficerResponse> {
    return this.http.post<LoanOfficerResponse>(this.apiUrl, request);
  }
}
