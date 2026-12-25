import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useLocation, useNavigate } from "react-router";
import Button from "../components/Button";
import Card from "../components/Card";
import ErrorMessage from "../components/ErrorMessage";
import Icon from "../components/Icon";
import { useAuth } from "../hooks/useAuth";
import styles from "./LoginPage.module.css";

type FieldErrors = { email?: string; password?: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(email: string, password: string): FieldErrors {
  const errors: FieldErrors = {};
  if (!EMAIL_PATTERN.test(email.trim())) errors.email = "Please enter a valid email address.";
  if (password === "") errors.password = "Please enter your password.";
  return errors;
}

// RequireAuth leaves the page the user wanted in the location state
function getReturnPath(state: unknown): string {
  if (typeof state === "object" && state !== null && "from" in state) {
    if (typeof state.from === "string") return state.from;
  }
  return "/";
}

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const returnPath = getReturnPath(location.state);

  // Runs after a successful login, and also when a signed-in user opens this page
  useEffect(() => {
    if (user) navigate(returnPath, { replace: true });
  }, [user, navigate, returnPath]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = validate(email, password);
    setFieldErrors(errors);
    setSubmitError(null);
    if (errors.email || errors.password) return;

    setIsSubmitting(true);
    const result = await login(email, password);
    setIsSubmitting(false);
    if (result.status === "error") setSubmitError(result.message);
  }

  return (
    <Card className={styles.loginCard}>
      <h1 className={styles.title}>Sign in</h1>
      <p className={styles.intro}>Use your university email to book a seat or a room.</p>

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <div className={styles.field}>
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="username"
            className={styles.input}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={fieldErrors.email !== undefined}
            aria-describedby="email-error"
          />
          <p id="email-error" className={styles.fieldError} aria-live="polite">
            {fieldErrors.email}
          </p>
        </div>

        <div className={styles.field}>
          <label htmlFor="password">Password</label>
          <div className={styles.passwordRow}>
            <input
              id="password"
              type={isPasswordVisible ? "text" : "password"}
              autoComplete="current-password"
              className={styles.input}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-invalid={fieldErrors.password !== undefined}
              aria-describedby="password-error"
            />
            <button
              type="button"
              className={styles.toggle}
              aria-label={isPasswordVisible ? "Hide password" : "Show password"}
              onClick={() => setIsPasswordVisible((prev) => !prev)}
            >
              <Icon name={isPasswordVisible ? "eye-off" : "eye"} />
            </button>
          </div>
          <p id="password-error" className={styles.fieldError} aria-live="polite">
            {fieldErrors.password}
          </p>
        </div>

        {submitError && <ErrorMessage message={submitError} />}

        <Button type="submit" isLoading={isSubmitting}>
          {isSubmitting ? "Signing in…" : "Sign in"}
        </Button>
      </form>
    </Card>
  );
}
