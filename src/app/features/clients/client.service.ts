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

  list(): Observable<Client[]> {
    return this.http.get<Client[]>(this.apiUrl);
  }

  /** 404 when the client does not exist or belongs to another loan officer. */
  get(id: string): Observable<Client> {
    return this.http.get<Client>(`${this.apiUrl}/${encodeURIComponent(id)}`);
  }

  /** 409 CLIENT_EMAIL_TAKEN when this loan officer already has a client with that email. */
  create(request: ClientRequest): Observable<Client> {
    return this.http.post<Client>(this.apiUrl, request);
  }

  /** Same errors as `create`, plus 404 as in `get`. */
  update(id: string, request: ClientRequest): Observable<Client> {
    return this.http.put<Client>(`${this.apiUrl}/${encodeURIComponent(id)}`, request);
  }

  /** Soft delete: the API stops returning the client but keeps its data. */
  deactivate(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${encodeURIComponent(id)}`);
  }
}
