import {Address} from '../onboarding/onboarding.models';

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
  /** Null for clients created before this field existed. */
  ssnLast4: string | null;
  /** Null for clients created before this field existed. */
  address: Address | null;
  loanNumber: string | null;
  lender: string | null;
  /** Set when the client was deactivated; such clients can be viewed but not changed. */
  deletedAt: string | null;
}

/** Mirrors ClientRequestDto (POST and PUT /me/clients). */
export interface ClientRequest {
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  ssnLast4: string;
  address: Address;
  loanNumber: string | null;
  lender: string | null;
}
