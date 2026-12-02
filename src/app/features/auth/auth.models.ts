export interface LoginRequest {
  email: string;
  password : string;
}

export interface AuthResponse{
  accessToken: string;
  tokenType: string;
  expiresIn: number;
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
}
