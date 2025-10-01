import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import { apiClient, setAuthToken } from "../lib/api";
import axios from "axios";

interface AuthContextProps {
  token: string | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextProps | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    const storedToken = typeof window !== "undefined" ? localStorage.getItem("jwt") : null;
    if (storedToken) {
      setToken(storedToken);
      setAuthToken(storedToken);
    }
  }, []);

  const value = useMemo<AuthContextProps>(() => ({
    token,
    isAuthenticated: Boolean(token),
    login: async (email: string, password: string) => {
      try {
        const response = await apiClient.post("/auth/login", { email, password });
        const receivedToken: string = response.data.access_token;
        setToken(receivedToken);
        setAuthToken(receivedToken);
        if (typeof window !== "undefined") {
          localStorage.setItem("jwt", receivedToken);
          localStorage.setItem("email", email);
        }
      } catch (error) {
        if (axios.isAxiosError(error)) {
          throw new Error(error.response?.data?.detail ?? "Login failed");
        }
        throw error;
      }
    },
    logout: () => {
      setToken(null);
      setAuthToken(null);
      if (typeof window !== "undefined") {
        localStorage.removeItem("jwt");
        localStorage.removeItem("email");
      }
      if (router.pathname !== "/login") {
        router.push("/login");
      }
    }
  }), [router, token]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
