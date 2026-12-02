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
  firstName: string;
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
