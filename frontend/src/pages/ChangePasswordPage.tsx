import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { changePassword } from "../api";
import AuthCard from "../components/AuthCard";
import Button from "../components/Button";
import ErrorMessage from "../components/ErrorMessage";
import PasswordField from "../components/PasswordField";
import { MIN_PASSWORD_LENGTH } from "../config";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import { checkConfirmation, checkNewPassword, hasErrors } from "../passwordForm";

type FieldName = "currentPassword" | "newPassword" | "confirmPassword";
type Passwords = Record<FieldName, string>;
type FieldErrors = Partial<Passwords>;

const EMPTY_PASSWORDS: Passwords = { currentPassword: "", newPassword: "", confirmPassword: "" };

// The form is validated before it is sent, so 400 means that the current password is wrong.
// Other problems (such as no connection) are shown above the button.
const HTTP_BAD_REQUEST = 400;

function validate({ currentPassword, newPassword, confirmPassword }: Passwords): FieldErrors {
  const isSame = newPassword !== "" && newPassword === currentPassword;
  return {
    currentPassword: currentPassword === "" ? "Please enter your current password." : undefined,
    newPassword:
      checkNewPassword(newPassword) ??
      (isSame ? "The new password must be different from the current one." : undefined),
    confirmPassword: checkConfirmation(newPassword, confirmPassword),
  };
}

export default function ChangePasswordPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [passwords, setPasswords] = useState<Passwords>(EMPTY_PASSWORDS);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // RequireAuth only shows this page to signed-in users, but TypeScript can't know that
  if (!user) return null;

  function handleChange(name: FieldName, value: string) {
    setPasswords((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = validate(passwords);
    setFieldErrors(errors);
    setSubmitError(null);
    if (hasErrors(errors)) return;

    setIsSaving(true);
    const result = await changePassword(passwords.currentPassword, passwords.newPassword);
    setIsSaving(false);

    if (result.status === "success") {
      showToast("success", "Your password has been changed.");
      navigate("/profile", { replace: true });
    } else if (result.httpStatus === HTTP_BAD_REQUEST) {
      setFieldErrors({ currentPassword: result.message });
    } else {
      setSubmitError(result.message);
    }
  }

  return (
    <AuthCard
      title="Change password"
      intro="This signs you out on all your other devices."
      footer={<Link to="/profile">Back to your profile</Link>}
      onSubmit={handleSubmit}
    >
      {/* Tells password managers which account the new password belongs to */}
      <input type="text" autoComplete="username" value={user.email} readOnly hidden />
      <PasswordField
        id="current-password"
        label="Current password"
        autoComplete="current-password"
        value={passwords.currentPassword}
        onChange={(value) => handleChange("currentPassword", value)}
        error={fieldErrors.currentPassword}
      />
      <PasswordField
        id="new-password"
        label="New password"
        autoComplete="new-password"
        hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
        value={passwords.newPassword}
        onChange={(value) => handleChange("newPassword", value)}
        error={fieldErrors.newPassword}
      />
      <PasswordField
        id="confirm-password"
        label="Repeat new password"
        autoComplete="new-password"
        value={passwords.confirmPassword}
        onChange={(value) => handleChange("confirmPassword", value)}
        error={fieldErrors.confirmPassword}
      />
      {submitError && <ErrorMessage message={submitError} />}
      <Button type="submit" isLoading={isSaving}>
        {isSaving ? "Saving…" : "Change password"}
      </Button>
    </AuthCard>
  );
}
