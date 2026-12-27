import { createContext, useContext } from "react";
import type { FetchResult, User } from "../types";

type AuthContextValue = {
  user: User | null;
  token: string | null;
  isLoading: boolean; // true while a saved token is checked after a refresh
  login: (email: string, password: string) => Promise<FetchResult<User>>;
  verifySignUp: (requestId: string, code: string) => Promise<FetchResult<User>>;
  logout: () => Promise<void>;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
