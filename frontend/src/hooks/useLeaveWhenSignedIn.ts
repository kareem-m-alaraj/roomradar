import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router";
import { useAuth } from "./useAuth";

// RequireAuth leaves the page the user wanted in the location state
function getReturnPath(state: unknown): string {
  if (typeof state === "object" && state !== null && "from" in state) {
    if (typeof state.from === "string") return state.from;
  }
  return "/";
}

// For the sign-in and sign-up pages. Runs after a successful sign-in, and also when a
// signed-in user opens one of these pages.
export function useLeaveWhenSignedIn(): void {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation();
  const returnPath = getReturnPath(state);

  useEffect(() => {
    if (user) navigate(returnPath, { replace: true });
  }, [user, navigate, returnPath]);
}
