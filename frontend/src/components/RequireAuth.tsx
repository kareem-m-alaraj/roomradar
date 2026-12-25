import { useEffect } from "react";
import type { ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { useAuth } from "../hooks/useAuth";
import type { Role } from "../types";
import ButtonLink from "./ButtonLink";
import EmptyState from "./EmptyState";
import Spinner from "./Spinner";

type RequireAuthProps = {
  role?: Role; // leave out when any signed-in user may see the page
  children: ReactNode;
};

// Only decides what the page shows. The backend checks every request again.
export default function RequireAuth({ role, children }: RequireAuthProps) {
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();

  useEffect(() => {
    if (isLoading || user) return;
    // The login page sends the user back to `from`. `replace` keeps the back button working.
    navigate("/login", { replace: true, state: { from: pathname + search } });
  }, [isLoading, user, navigate, pathname, search]);

  if (isLoading) return <Spinner label="Checking your account" />;
  if (!user) return null;
  if (role && user.role !== role) {
    return (
      <EmptyState
        icon="lock"
        title="You don't have access to this page"
        message={`Only ${role} accounts can open it.`}
      >
        <ButtonLink to="/">Back to the rooms</ButtonLink>
      </EmptyState>
    );
  }
  return children;
}
