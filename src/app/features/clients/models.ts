/** Mirrors the backend enum com.avocadotech.assetsledger.client.Client.ServiceStatus. */
export type ServiceStatus = 'NO_ACTION' | 'LINK_SENT' | 'NEEDS_REVIEW' | 'VERIFIED' | 'LINK_EXPIRED';

/** Mirrors ClientResponseDto (GET /me/clients). */
export interface Client {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  /** 10 digits, e.g. "3055551234". */
  phone: string;
  serviceStatus: ServiceStatus;
  /** Server local time without zone, e.g. "2026-12-14T22:16:35.123". */
  createdAt: string;
}

/** Mirrors ClientRequestDto (POST and PUT /me/clients). */
export interface ClientRequest {
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
}
