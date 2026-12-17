import {inject, Injectable} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {Observable} from 'rxjs';
import {environment} from '../../../environments/environment';
import {Client, ClientRequest} from './models';

/** Clients of the signed-in loan officer (/me/clients). The JWT identifies the loan officer. */
@Injectable({
  providedIn: 'root',
})
export class ClientService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/me/clients`;

  list(includeDeactivated = false): Observable<Client[]> {
    return this.http.get<Client[]>(this.apiUrl, {params: includeDeactivated ? {includeDeactivated} : {}});
  }

  /** 404 when the client does not exist or belongs to another loan officer. */
  get(id: string): Observable<Client> {
    return this.http.get<Client>(`${this.apiUrl}/${encodeURIComponent(id)}`);
  }

  /** 409 CLIENT_EMAIL_TAKEN when this loan officer already has a client with that email. */
  create(request: ClientRequest): Observable<Client> {
    return this.http.post<Client>(this.apiUrl, request);
  }

  /** Same errors as `create`, plus 404 when the client is missing or deactivated. */
  update(id: string, request: ClientRequest): Observable<Client> {
    return this.http.put<Client>(`${this.apiUrl}/${encodeURIComponent(id)}`, request);
  }

  /** Soft delete: the client becomes read-only and leaves the default list, but its data is kept. */
  deactivate(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${encodeURIComponent(id)}`);
  }
}
