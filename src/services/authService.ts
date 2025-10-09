import { LoginCredentials, AuthResponse, AuthError } from "@/types/auth";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3001";

class AuthService {
  private tokenKey = "euem_jwt_token";
  private userKey = "euem_user";

  async login(credentials: LoginCredentials): Promise<AuthResponse> {
    console.log('[AuthService] Login attempt to:', `${API_BASE_URL}/auth/login`);
    try {
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(credentials),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Login failed");
      }

      const data: AuthResponse = await response.json();
      console.log('[AuthService] Login successful, response data:', data);
      console.log('[AuthService] Response keys:', Object.keys(data));
      
      // Handle both 'token' and 'access_token' field names
      const token = data.token || data.access_token;
      console.log('[AuthService] Token from response:', token);
      console.log('[AuthService] Token type:', typeof token);
      
      if (!token) {
        console.error('[AuthService] No token found in response!');
        throw new Error('No token received from server');
      }
      
      // Handle user data
      const user = data.user || (data.username ? { id: data.username, username: data.username } : null);
      console.log('[AuthService] User from response:', user);
      
      this.setToken(token);
      if (user) {
        this.setUser(user);
      }
      return data;
    } catch (error) {
      if (error instanceof Error) {
        throw error;
      }
      throw new Error("An unexpected error occurred during login");
    }
  }

  setToken(token: string): void {
    console.log('[AuthService] setToken called with:', token);
    console.log('[AuthService] setToken type:', typeof token);
    if (typeof window !== "undefined") {
      if (!token || token === "undefined") {
        console.error('[AuthService] Attempted to store invalid token:', token);
        return;
      }
      localStorage.setItem(this.tokenKey, token);
      console.log('[AuthService] Token stored in localStorage');
    }
  }

  getToken(): string | null {
    if (typeof window !== "undefined") {
      const token = localStorage.getItem(this.tokenKey);
      console.log('[AuthService] getToken called, token exists:', !!token);
      console.log('[AuthService] getToken value:', token);
      
      // Clear invalid tokens
      if (token === "undefined" || token === "null") {
        console.error('[AuthService] Invalid token found in storage, clearing...');
        localStorage.removeItem(this.tokenKey);
        return null;
      }
      
      return token;
    }
    console.log('[AuthService] getToken called outside browser context');
    return null;
  }

  setUser(user: { id: string; username: string }): void {
    if (typeof window !== "undefined") {
      localStorage.setItem(this.userKey, JSON.stringify(user));
    }
  }

  getUser(): { id: string; username: string } | null {
    if (typeof window !== "undefined") {
      const user = localStorage.getItem(this.userKey);
      return user ? JSON.parse(user) : null;
    }
    return null;
  }

  logout(): void {
    if (typeof window !== "undefined") {
      localStorage.removeItem(this.tokenKey);
      localStorage.removeItem(this.userKey);
    }
  }

  isAuthenticated(): boolean {
    return this.getToken() !== null;
  }
}

export const authService = new AuthService();

