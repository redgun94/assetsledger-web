export interface LoginRequest {
  email: string;
  password : string;
}

/** Mirrors the backend enum com.avocadotech.assetsledger.user.AccountStatus. */
export type AccountStatus = 'PENDING_PROFILE' | 'ACTIVE' | 'SUSPENDED' | 'DELETED';

export interface AuthResponse{
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  accountStatus: AccountStatus;
}

export interface RegisterRequest{
  /** Mirrors UserRequestDto: the backend calls the first name `name`. */
  name: string;
  lastName: string;
  email: string;
  phone: string;
  password:string;
}

export interface UserResponse {
  id: string;
  name:string;
  lastName: string;
  email: string;
  accountStatus: AccountStatus;
}
