import {inject, Injectable} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {catchError, forkJoin, map, Observable, of} from 'rxjs';
import {environment} from '../../environments/environment';
import {UserResponse} from '../features/auth/auth.models';
import {LoanOfficerService} from '../features/onboarding/loan-officer.service';

/** What the app shell shows about the signed-in loan officer. */
export interface ProfileSummary {
  fullName: string;
  /** Null for assistants and processors without a personal NMLS. */
  nmls: string | null;
}

@Injectable({
  providedIn: 'root',
})
export class ProfileService {
  private readonly http = inject(HttpClient);
  private readonly loanOfficerService = inject(LoanOfficerService);

  /** Emits null when the profile cannot be loaded; the shell then simply hides it. */
  summary(): Observable<ProfileSummary | null> {
    return forkJoin({
      user: this.http.get<UserResponse>(`${environment.apiUrl}/me`),
      officer: this.loanOfficerService.getMine(),
    }).pipe(
      map(({user, officer}) => ({fullName: `${user.name} ${user.lastName}`, nmls: officer.nmls})),
      catchError(() => of(null)),
    );
  }
}
