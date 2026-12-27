import { useState } from "react";
import type { ChangeEvent, KeyboardEvent } from "react";
import {
  findMemberEmailError,
  MIN_MEMBER_EMAILS,
  normalizeEmail,
  STUDENT_EMAIL_DOMAIN,
} from "../bookingRules";
import Button from "./Button";
import styles from "./MemberEmails.module.css";

type MemberEmailsProps = {
  emails: string[];
  ownEmail: string;
  error?: string; // from the form, when there are not enough emails
  disabled: boolean;
  onChange: (emails: string[]) => void;
};

const VISIBLE_EMAILS = 5;

// BR-B16: the student emails of the other group members
export default function MemberEmails({
  emails,
  ownEmail,
  error,
  disabled,
  onChange,
}: MemberEmailsProps) {
  const [newEmail, setNewEmail] = useState("");
  const [newEmailError, setNewEmailError] = useState<string | null>(null);
  const [selectedEmails, setSelectedEmails] = useState<string[]>([]);

  function handleAdd() {
    const email = normalizeEmail(newEmail);
    const problem = findMemberEmailError(email, emails, ownEmail);
    setNewEmailError(problem);
    if (problem) return;
    onChange([...emails, email]);
    setNewEmail("");
  }

  // Enter would send the whole form, but here it means "add this email"
  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    handleAdd();
  }

  function handleSelect(event: ChangeEvent<HTMLSelectElement>) {
    setSelectedEmails(Array.from(event.target.selectedOptions, (option) => option.value));
  }

  function handleRemove() {
    onChange(emails.filter((email) => !selectedEmails.includes(email)));
    setSelectedEmails([]);
  }

  return (
    <div className={styles.memberEmails}>
      <div className={styles.field}>
        <label htmlFor="newEmail">Student email of a group member</label>
        <div className={styles.addRow}>
          <input
            id="newEmail"
            type="email"
            autoComplete="off"
            placeholder={`name@${STUDENT_EMAIL_DOMAIN}`}
            className={styles.input}
            value={newEmail}
            onChange={(event) => {
              setNewEmail(event.target.value);
              setNewEmailError(null);
            }}
            onKeyDown={handleKeyDown}
            disabled={disabled}
            aria-invalid={newEmailError !== null}
            aria-describedby="newEmail-error"
          />
          <Button variant="secondary" onClick={handleAdd} disabled={disabled}>
            Add
          </Button>
        </div>
        <p id="newEmail-error" className={styles.fieldError} aria-live="polite">
          {newEmailError}
        </p>
      </div>

      <div className={styles.field}>
        <label htmlFor="memberEmails">Group members without you</label>
        <select
          id="memberEmails"
          multiple
          size={VISIBLE_EMAILS}
          className={styles.input}
          value={selectedEmails}
          onChange={handleSelect}
          disabled={disabled}
          aria-invalid={error !== undefined}
          aria-describedby="memberEmails-count memberEmails-error"
        >
          {emails.map((email) => (
            <option key={email} value={email}>
              {email}
            </option>
          ))}
        </select>
        <p id="memberEmails-count" className={styles.hint} aria-live="polite">
          {emails.length} added, at least {MIN_MEMBER_EMAILS} needed. Hold Ctrl (Cmd on a Mac) to
          select several.
        </p>
        <p id="memberEmails-error" className={styles.fieldError} aria-live="polite">
          {error}
        </p>
        <Button
          variant="secondary"
          onClick={handleRemove}
          disabled={disabled || selectedEmails.length === 0}
        >
          Remove selected
        </Button>
      </div>
    </div>
  );
}
