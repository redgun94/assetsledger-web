import {HttpErrorResponse} from '@angular/common/http';

/** Mirrors the backend enum com.avocadotech.assetsledger.common.exception.ErrorCode. */
export type ApiErrorCode =
  | 'EMAIL_TAKEN'
  | 'USER_ALREADY_DELETED'
  | 'NMLS_TAKEN'
  | 'PROFILE_ALREADY_COMPLETED'
  | 'COMPANY_ALREADY_EXISTS'
  | 'CLIENT_EMAIL_TAKEN';

/** The `code` property of the API's ProblemDetail. Branch on this, never on `detail` (free text). */
export function apiErrorCode(err: HttpErrorResponse): ApiErrorCode | null {
  return err.error?.code ?? null;
}
