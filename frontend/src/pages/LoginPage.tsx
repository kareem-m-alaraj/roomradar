import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useLocation } from "react-router";
import AuthCard from "../components/AuthCard";
import Button from "../components/Button";
import ErrorMessage from "../components/ErrorMessage";
import FormField from "../components/FormField";
import PasswordField from "../components/PasswordField";
import { useAuth } from "../hooks/useAuth";
import { useLeaveWhenSignedIn } from "../hooks/useLeaveWhenSignedIn";

type FieldErrors = { email?: string; password?: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(email: string, password: string): FieldErrors {
  const errors: FieldErrors = {};
  if (!EMAIL_PATTERN.test(email.trim())) errors.email = "Please enter a valid email address.";
  if (password === "") errors.password = "Please enter your password.";
  return errors;
}

export default function LoginPage() {
  const { login } = useAuth();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useLeaveWhenSignedIn();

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
    <AuthCard
      title="Sign in"
      intro="Use your university email to book a seat or a room."
      footer={
        <>
          New here?{" "}
          <Link to="/signup" state={location.state}>
            Create an account
          </Link>
        </>
      }
      onSubmit={handleSubmit}
    >
      <FormField id="email" label="Email" error={fieldErrors.email}>
        <input
          id="email"
          type="email"
          autoComplete="username"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={fieldErrors.email !== undefined}
          aria-describedby="email-error"
        />
      </FormField>
      <PasswordField
        id="password"
        label="Password"
        autoComplete="current-password"
        value={password}
        onChange={setPassword}
        error={fieldErrors.password}
      />
      <Link to="/forgot-password">Forgot password?</Link>

      {submitError && <ErrorMessage message={submitError} />}

      <Button type="submit" isLoading={isSubmitting}>
        {isSubmitting ? "Signing in…" : "Sign in"}
      </Button>
    </AuthCard>
  );
}
