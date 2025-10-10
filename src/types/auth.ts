export interface LoginCredentials {
  username: string;
  password: string;
}

export interface AuthResponse {
  token?: string;
  access_token?: string;  // FastAPI often uses this name
  user?: {
    id: string;
    username: string;
  };
  username?: string;  // Sometimes returned directly
}

export interface AuthError {
  message: string;
  code?: string;
}


