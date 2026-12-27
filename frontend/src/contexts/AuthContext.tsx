import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import * as api from "../api";
import { AuthContext } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import type { FetchResult, User } from "../types";

export default function AuthProvider({ children }: { children: ReactNode }) {
  const { showToast } = useToast();
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(api.getToken);
  const [isLoading, setIsLoading] = useState(token !== null);

  const forgetUser = useCallback(() => {
    api.clearToken();
    setToken(null);
    setUser(null);
  }, []);

  // Any request can find out that the session is over, for example after a server restart
  useEffect(() => {
    api.setSessionEndHandler(() => {
      forgetUser();
      showToast("info", "Your session has ended. Please sign in again.");
    });
    return () => api.setSessionEndHandler(() => {});
  }, [forgetUser, showToast]);

  // After a refresh only the token is left, so ask the server who it belongs to
  useEffect(() => {
    if (!api.getToken()) return;
    let isCurrent = true;

    async function loadUser() {
      const result = await api.getMe();
      if (!isCurrent) return;
      if (result.status === "success") {
        setUser(result.data);
      } else if (api.getToken()) {
        // The token may still be fine, the server just didn't answer. Keep it for the next try.
        showToast("error", result.message);
      }
      setIsLoading(false);
    }

    loadUser();
    return () => {
      isCurrent = false;
    };
  }, [showToast]);

  // Signing in and finishing a sign-up get the same answer from the server
  const startSession = useCallback(
    (result: FetchResult<{ user: User; token: string }>): FetchResult<User> => {
      if (result.status === "error") return result;
      api.saveToken(result.data.token);
      setToken(result.data.token);
      setUser(result.data.user);
      return { status: "success", data: result.data.user };
    },
    [],
  );

  const login = useCallback(
    async (email: string, password: string) => startSession(await api.login(email, password)),
    [startSession],
  );

  const verifySignUp = useCallback(
    async (requestId: string, code: string) =>
      startSession(await api.verifySignUp(requestId, code)),
    [startSession],
  );

  const logout = useCallback(async () => {
    await api.logout();
    // No token left means the session had already ended, and the user was told so
    if (!api.getToken()) return;
    forgetUser();
    showToast("success", "You're signed out.");
  }, [forgetUser, showToast]);

  const value = useMemo(
    () => ({ user, token, isLoading, login, verifySignUp, logout }),
    [user, token, isLoading, login, verifySignUp, logout],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
