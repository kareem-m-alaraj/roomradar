import { useState } from "react";
import type { FormEvent } from "react";
import { changePassword } from "../api";
import Button from "../components/Button";
import Card from "../components/Card";
import ErrorMessage from "../components/ErrorMessage";
import Icon from "../components/Icon";
import { MIN_PASSWORD_LENGTH } from "../config";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import type { Role } from "../types";
import styles from "./ProfilePage.module.css";

type FieldName = "currentPassword" | "newPassword" | "confirmPassword";
type Passwords = Record<FieldName, string>;
type FieldErrors = Partial<Passwords>;

const FIELDS: { name: FieldName; label: string; autoComplete: string }[] = [
  { name: "currentPassword", label: "Current password", autoComplete: "current-password" },
  { name: "newPassword", label: "New password", autoComplete: "new-password" },
  { name: "confirmPassword", label: "Confirm new password", autoComplete: "new-password" },
];

const EMPTY_PASSWORDS: Passwords = { currentPassword: "", newPassword: "", confirmPassword: "" };

const ALL_HIDDEN: Record<FieldName, boolean> = {
  currentPassword: false,
  newPassword: false,
  confirmPassword: false,
};

const ROLE_LABELS: Record<Role, string> = { student: "Student", club: "Club", admin: "Admin" };

// The form is validated before it is sent, so 400 means that the current password is wrong.
// Other problems (such as no connection) are shown above the button.
const HTTP_BAD_REQUEST = 400;

function validate({ currentPassword, newPassword, confirmPassword }: Passwords): FieldErrors {
  const errors: FieldErrors = {};
  if (currentPassword === "") errors.currentPassword = "Please enter your current password.";

  if (newPassword === "") {
    errors.newPassword = "Please enter a new password.";
  } else if (newPassword.length < MIN_PASSWORD_LENGTH) {
    errors.newPassword = `The new password must have at least ${MIN_PASSWORD_LENGTH} characters.`;
  } else if (newPassword === currentPassword) {
    errors.newPassword = "The new password must be different from the current one.";
  }

  if (confirmPassword === "") {
    errors.confirmPassword = "Please enter the new password again.";
  } else if (confirmPassword !== newPassword) {
    errors.confirmPassword = "The two new passwords don't match.";
  }
  return errors;
}

export default function ProfilePage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [passwords, setPasswords] = useState<Passwords>(EMPTY_PASSWORDS);
  const [visibleFields, setVisibleFields] = useState(ALL_HIDDEN);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // RequireAuth only shows this page to signed-in users, but TypeScript can't know that
  if (!user) return null;

  function handleChange(name: FieldName, value: string) {
    setPasswords((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
  }

  function toggleVisibility(name: FieldName) {
    setVisibleFields((prev) => ({ ...prev, [name]: !prev[name] }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = validate(passwords);
    setFieldErrors(errors);
    setSubmitError(null);
    if (Object.keys(errors).length > 0) return;

    setIsSaving(true);
    const result = await changePassword(passwords.currentPassword, passwords.newPassword);
    setIsSaving(false);

    if (result.status === "success") {
      setPasswords(EMPTY_PASSWORDS);
      setVisibleFields(ALL_HIDDEN);
      showToast("success", "Your password has been changed.");
    } else if (result.httpStatus === HTTP_BAD_REQUEST) {
      setFieldErrors({ currentPassword: result.message });
    } else {
      setSubmitError(result.message);
    }
  }

  return (
    <div className={styles.profile}>
      <h1 className={styles.title}>Your profile</h1>

      <Card>
        <section aria-labelledby="account-heading">
          <h2 id="account-heading" className={styles.heading}>
            Account
          </h2>
          <dl className={styles.details}>
            <div>
              <dt>Name</dt>
              <dd>{user.name}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{user.email}</dd>
            </div>
            <div>
              <dt>Account type</dt>
              <dd>{ROLE_LABELS[user.role]}</dd>
            </div>
            {user.faculty && (
              <div>
                <dt>Faculty</dt>
                <dd>{user.faculty}</dd>
              </div>
            )}
          </dl>
        </section>
      </Card>

      <Card>
        <section aria-labelledby="password-heading">
          <h2 id="password-heading" className={styles.heading}>
            Change password
          </h2>
          <p className={styles.intro}>
            Use at least {MIN_PASSWORD_LENGTH} characters that you don't use anywhere else.
          </p>

          <form className={styles.form} onSubmit={handleSubmit} noValidate>
            {/* Tells password managers which account the new password belongs to */}
            <input type="text" autoComplete="username" value={user.email} readOnly hidden />

            {FIELDS.map(({ name, label, autoComplete }) => (
              <div key={name} className={styles.field}>
                <label htmlFor={name}>{label}</label>
                <div className={styles.passwordRow}>
                  <input
                    id={name}
                    type={visibleFields[name] ? "text" : "password"}
                    autoComplete={autoComplete}
                    className={styles.input}
                    value={passwords[name]}
                    onChange={(event) => handleChange(name, event.target.value)}
                    aria-invalid={fieldErrors[name] !== undefined}
                    aria-describedby={`${name}-error`}
                  />
                  <button
                    type="button"
                    className={styles.toggle}
                    aria-label={`${visibleFields[name] ? "Hide" : "Show"} ${label.toLowerCase()}`}
                    onClick={() => toggleVisibility(name)}
                  >
                    <Icon name={visibleFields[name] ? "eye-off" : "eye"} />
                  </button>
                </div>
                <p id={`${name}-error`} className={styles.fieldError} aria-live="polite">
                  {fieldErrors[name]}
                </p>
              </div>
            ))}

            {submitError && <ErrorMessage message={submitError} />}

            <Button type="submit" isLoading={isSaving}>
              {isSaving ? "Saving…" : "Change password"}
            </Button>
          </form>
        </section>
      </Card>
    </div>
  );
}
