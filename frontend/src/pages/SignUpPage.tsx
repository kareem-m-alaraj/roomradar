import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useLocation } from "react-router";
import { signUp } from "../api";
import AuthCard from "../components/AuthCard";
import Button from "../components/Button";
import CodeField from "../components/CodeField";
import ErrorMessage from "../components/ErrorMessage";
import FormField from "../components/FormField";
import PasswordField from "../components/PasswordField";
import { MAX_NAME_LENGTH, MIN_PASSWORD_LENGTH, STUDENT_EMAIL_DOMAIN } from "../config";
import { useAuth } from "../hooks/useAuth";
import { useLeaveWhenSignedIn } from "../hooks/useLeaveWhenSignedIn";
import { useToast } from "../hooks/useToast";
import { checkCode, checkConfirmation, checkNewPassword, hasErrors } from "../passwordForm";

type FieldName = "name" | "email" | "password" | "confirmPassword" | "code";
type Values = Record<FieldName, string>;
type FieldErrors = Partial<Values>;

const EMPTY_VALUES: Values = { name: "", email: "", password: "", confirmPassword: "", code: "" };

function validate({ name, email, password, confirmPassword }: Values): FieldErrors {
  const trimmedEmail = email.trim().toLowerCase();
  const isStudentEmail =
    trimmedEmail.endsWith(`@${STUDENT_EMAIL_DOMAIN}`) && /^[^\s@]+@[^\s@]+$/.test(trimmedEmail);
  return {
    name: name.trim() === "" ? "Please enter your name." : undefined,
    email: isStudentEmail
      ? undefined
      : `Please use your IUS student email, which ends with @${STUDENT_EMAIL_DOMAIN}.`,
    password: checkNewPassword(password),
    confirmPassword: checkConfirmation(password, confirmPassword),
  };
}

// Two steps: the form, and then the code that was sent to the email
export default function SignUpPage() {
  const { verifySignUp } = useAuth();
  const { showToast } = useToast();
  const location = useLocation();
  const [values, setValues] = useState<Values>(EMPTY_VALUES);
  const [requestId, setRequestId] = useState<string | null>(null); // set in the second step
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useLeaveWhenSignedIn();

  function handleChange(name: FieldName, value: string) {
    setValues((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
  }

  // Also used to send another code. Returns whether a code was sent.
  async function sendCode(): Promise<boolean> {
    setSubmitError(null);
    setIsSubmitting(true);
    const result = await signUp(values.name, values.email, values.password);
    setIsSubmitting(false);
    if (result.status === "error") {
      setSubmitError(result.message);
      return false;
    }
    setRequestId(result.data.requestId);
    handleChange("code", "");
    return true;
  }

  async function handleDetailsSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = validate(values);
    setFieldErrors(errors);
    setSubmitError(null);
    if (!hasErrors(errors)) await sendCode();
  }

  async function handleResend() {
    if (await sendCode()) showToast("success", "We sent you a new code.");
  }

  async function handleCodeSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const codeError = checkCode(values.code);
    setFieldErrors({ code: codeError });
    setSubmitError(null);
    if (codeError || !requestId) return;

    setIsSubmitting(true);
    const result = await verifySignUp(requestId, values.code);
    setIsSubmitting(false);
    if (result.status === "error") setSubmitError(result.message);
    else showToast("success", `Welcome to RoomRadar, ${result.data.name}!`);
  }

  function handleBack() {
    setRequestId(null);
    setSubmitError(null);
  }

  if (requestId) {
    return (
      <AuthCard
        key="code"
        title="Check your email"
        intro={`We sent an email to ${values.email.trim()}. Enter the code to finish.`}
        onSubmit={handleCodeSubmit}
      >
        <CodeField
          value={values.code}
          onChange={(value) => handleChange("code", value)}
          error={fieldErrors.code}
        />
        {submitError && <ErrorMessage message={submitError} />}
        <Button type="submit" isLoading={isSubmitting}>
          Create account
        </Button>
        <Button variant="secondary" disabled={isSubmitting} onClick={handleResend}>
          Send a new code
        </Button>
        <Button variant="ghost" disabled={isSubmitting} onClick={handleBack}>
          Change my details
        </Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      key="details"
      title="Create an account"
      intro="You need your IUS student email. We'll send you a code to check it."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" state={location.state}>
            Sign in
          </Link>
        </>
      }
      onSubmit={handleDetailsSubmit}
    >
      <FormField id="name" label="Full name" error={fieldErrors.name}>
        <input
          id="name"
          type="text"
          autoComplete="name"
          maxLength={MAX_NAME_LENGTH}
          value={values.name}
          onChange={(event) => handleChange("name", event.target.value)}
          aria-invalid={fieldErrors.name !== undefined}
          aria-describedby="name-error"
        />
      </FormField>
      <FormField id="email" label="IUS student email" error={fieldErrors.email}>
        <input
          id="email"
          type="email"
          autoComplete="username"
          placeholder={`studentID@${STUDENT_EMAIL_DOMAIN}`}
          value={values.email}
          onChange={(event) => handleChange("email", event.target.value)}
          aria-invalid={fieldErrors.email !== undefined}
          aria-describedby="email-error"
        />
      </FormField>
      <PasswordField
        id="password"
        label="Password"
        autoComplete="new-password"
        hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
        value={values.password}
        onChange={(value) => handleChange("password", value)}
        error={fieldErrors.password}
      />
      <PasswordField
        id="confirm-password"
        label="Repeat password"
        autoComplete="new-password"
        value={values.confirmPassword}
        onChange={(value) => handleChange("confirmPassword", value)}
        error={fieldErrors.confirmPassword}
      />
      {submitError && <ErrorMessage message={submitError} />}
      <Button type="submit" isLoading={isSubmitting}>
        {isSubmitting ? "Sending the code…" : "Continue"}
      </Button>
    </AuthCard>
  );
}
