import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { requestPasswordReset, resetPassword } from "../api";
import AuthCard from "../components/AuthCard";
import Button from "../components/Button";
import CodeField from "../components/CodeField";
import ErrorMessage from "../components/ErrorMessage";
import FormField from "../components/FormField";
import PasswordField from "../components/PasswordField";
import { MIN_PASSWORD_LENGTH } from "../config";
import { useToast } from "../hooks/useToast";
import { checkCode, checkConfirmation, checkNewPassword, hasErrors } from "../passwordForm";

type FieldName = "email" | "code" | "newPassword" | "confirmPassword";
type Values = Record<FieldName, string>;
type FieldErrors = Partial<Values>;

const EMPTY_VALUES: Values = { email: "", code: "", newPassword: "", confirmPassword: "" };
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Two steps: the email, and then the code from the email with a new password
export default function ForgotPasswordPage() {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [values, setValues] = useState<Values>(EMPTY_VALUES);
  const [requestId, setRequestId] = useState<string | null>(null); // set in the second step
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleChange(name: FieldName, value: string) {
    setValues((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
  }

  // Also used to send another code. Returns whether the request was accepted.
  async function sendCode(): Promise<boolean> {
    setSubmitError(null);
    setIsSubmitting(true);
    const result = await requestPasswordReset(values.email);
    setIsSubmitting(false);
    if (result.status === "error") {
      setSubmitError(result.message);
      return false;
    }
    setRequestId(result.data.requestId);
    handleChange("code", "");
    return true;
  }

  async function handleEmailSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const isValid = EMAIL_PATTERN.test(values.email.trim());
    setFieldErrors({ email: isValid ? undefined : "Please enter a valid email address." });
    setSubmitError(null);
    if (isValid) await sendCode();
  }

  async function handleResend() {
    if (await sendCode()) showToast("success", "We sent a new code if this email has an account.");
  }

  async function handleResetSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors: FieldErrors = {
      code: checkCode(values.code),
      newPassword: checkNewPassword(values.newPassword),
      confirmPassword: checkConfirmation(values.newPassword, values.confirmPassword),
    };
    setFieldErrors(errors);
    setSubmitError(null);
    if (hasErrors(errors) || !requestId) return;

    setIsSubmitting(true);
    const result = await resetPassword(requestId, values.code, values.newPassword);
    setIsSubmitting(false);
    if (result.status === "error") {
      setSubmitError(result.message);
      return;
    }
    showToast("success", "Your password has been changed. You can sign in now.");
    navigate("/login", { replace: true });
  }

  function handleBack() {
    setRequestId(null);
    setSubmitError(null);
  }

  if (requestId) {
    return (
      <AuthCard
        key="reset"
        title="Choose a new password"
        intro={`If ${values.email.trim()} has an account, we sent it a code.`}
        onSubmit={handleResetSubmit}
      >
        <CodeField
          value={values.code}
          onChange={(value) => handleChange("code", value)}
          error={fieldErrors.code}
        />
        <PasswordField
          id="new-password"
          label="New password"
          autoComplete="new-password"
          hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
          value={values.newPassword}
          onChange={(value) => handleChange("newPassword", value)}
          error={fieldErrors.newPassword}
        />
        <PasswordField
          id="confirm-password"
          label="Repeat new password"
          autoComplete="new-password"
          value={values.confirmPassword}
          onChange={(value) => handleChange("confirmPassword", value)}
          error={fieldErrors.confirmPassword}
        />
        {submitError && <ErrorMessage message={submitError} />}
        <Button type="submit" isLoading={isSubmitting}>
          Change password
        </Button>
        <Button variant="secondary" disabled={isSubmitting} onClick={handleResend}>
          Send a new code
        </Button>
        <Button variant="ghost" disabled={isSubmitting} onClick={handleBack}>
          Use another email
        </Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      key="email"
      title="Forgot your password?"
      intro="Enter your email and we'll send you a code to choose a new one."
      footer={<Link to="/login">Back to sign in</Link>}
      onSubmit={handleEmailSubmit}
    >
      <FormField id="email" label="Email" error={fieldErrors.email}>
        <input
          id="email"
          type="email"
          autoComplete="username"
          value={values.email}
          onChange={(event) => handleChange("email", event.target.value)}
          aria-invalid={fieldErrors.email !== undefined}
          aria-describedby="email-error"
        />
      </FormField>
      {submitError && <ErrorMessage message={submitError} />}
      <Button type="submit" isLoading={isSubmitting}>
        {isSubmitting ? "Sending the code…" : "Send code"}
      </Button>
    </AuthCard>
  );
}
