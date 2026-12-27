import { useState } from "react";
import type { FormEvent } from "react";
import { createClub, deleteClub, getClubs } from "../api";
import { normalizeEmail, STUDENT_EMAIL_DOMAIN } from "../bookingRules";
import { useFetch } from "../hooks/useFetch";
import { useToast } from "../hooks/useToast";
import type { Club } from "../types";
import styles from "./AdminClubs.module.css";
import AdminList from "./AdminList";
import AdminRow from "./AdminRow";
import Button from "./Button";
import Card from "./Card";
import ErrorMessage from "./ErrorMessage";
import FormField from "./FormField";

// A new club account whose password the admin still has to write down
export type NewClubAccount = { club: Club; temporaryPassword: string };

type AdminClubsProps = {
  // Kept by the page: the server never shows a password again, so opening another section
  // must not lose it
  newAccounts: NewClubAccount[];
  onAccountCreated: (account: NewClubAccount) => void;
  onPasswordSaved: (clubId: number) => void;
};

type FieldErrors = { name?: string; email?: string };

const EMAIL_ENDING = `@${STUDENT_EMAIL_DOMAIN}`;
const EMAIL_NAME_PATTERN = /^[^\s@]+$/;

function validate(name: string, email: string): FieldErrors {
  const errors: FieldErrors = {};
  if (name === "") errors.name = "Please enter the name of the club.";
  const isClubEmail =
    email.endsWith(EMAIL_ENDING) && EMAIL_NAME_PATTERN.test(email.slice(0, -EMAIL_ENDING.length));
  if (!isClubEmail) errors.email = `Please enter an email that ends with ${EMAIL_ENDING}.`;
  return errors;
}

// BR-U01, BR-U03: this list decides which accounts are clubs
export default function AdminClubs({
  newAccounts,
  onAccountCreated,
  onPasswordSaved,
}: AdminClubsProps) {
  const { showToast } = useToast();
  const { data: clubs, loading, error, reload } = useFetch(getClubs, []);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [removingId, setRemovingId] = useState<number | null>(null);

  // slice() makes a copy, because sort() changes the array itself
  const sortedClubs = (clubs ?? []).slice().sort((a, b) => a.name.localeCompare(b.name));

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clubName = name.trim();
    const clubEmail = normalizeEmail(email);
    const errors = validate(clubName, clubEmail);
    setFieldErrors(errors);
    setSubmitError(null);
    if (Object.keys(errors).length > 0) return;

    setIsAdding(true);
    const result = await createClub(clubName, clubEmail);
    setIsAdding(false);
    if (result.status === "error") {
      setSubmitError(result.message);
      return;
    }
    const { club, temporaryPassword } = result.data;
    if (temporaryPassword === null) {
      showToast("info", `${club.name} has been added. It keeps the password of its old account.`);
    } else {
      showToast("success", `${club.name} has been added.`);
      onAccountCreated({ club, temporaryPassword });
    }
    setName("");
    setEmail("");
    reload();
  }

  async function handleRemove(club: Club) {
    const warning = `Remove ${club.name} from the club list? Its account stays, but from the next sign-in it is a student account.`;
    if (!confirm(warning)) return;
    setRemovingId(club.id);
    const result = await deleteClub(club.id);
    setRemovingId(null);
    if (result.status === "success") showToast("success", `${club.name} has been removed.`);
    else showToast("error", result.message);
    reload(); // after an error too: another admin may have removed it already
  }

  return (
    <section className={styles.section} aria-labelledby="clubs-heading">
      <h2 id="clubs-heading">Clubs</h2>

      <Card>
        <form className={styles.form} onSubmit={handleAdd} noValidate>
          <div className={styles.fields}>
            <FormField id="club-name" label="Club name" error={fieldErrors.name}>
              <input
                id="club-name"
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  setFieldErrors({});
                }}
                disabled={isAdding}
                aria-invalid={fieldErrors.name !== undefined}
                aria-describedby="club-name-error"
              />
            </FormField>
            <FormField id="club-email" label="Club email" error={fieldErrors.email}>
              <input
                id="club-email"
                type="email"
                autoComplete="off"
                placeholder={`club${EMAIL_ENDING}`}
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setFieldErrors({});
                }}
                disabled={isAdding}
                aria-invalid={fieldErrors.email !== undefined}
                aria-describedby="club-email-error"
              />
            </FormField>
          </div>
          {submitError && <ErrorMessage message={submitError} />}
          <Button type="submit" className={styles.submit} isLoading={isAdding}>
            {isAdding ? "Adding…" : "Add club"}
          </Button>
        </form>
      </Card>

      <div className={styles.accounts} aria-live="polite">
        {newAccounts.map(({ club, temporaryPassword }) => (
          <Card key={club.id} className={styles.account}>
            <h3>Temporary password for {club.name}</h3>
            <p>
              Give it to the club now. It is shown only once and is gone when you leave this page.
              The club can change it on its profile page.
            </p>
            <p>{club.email}</p>
            <p>
              <code className={styles.password}>{temporaryPassword}</code>
            </p>
            <Button variant="secondary" onClick={() => onPasswordSaved(club.id)}>
              I have saved it<span className="visually-hidden">, hide the one for {club.name}</span>
            </Button>
          </Card>
        ))}
      </div>

      <AdminList
        isLoaded={clubs !== null}
        loading={loading}
        error={error}
        onRetry={reload}
        emptyMessage={sortedClubs.length === 0 ? "No clubs yet." : null}
      >
        {sortedClubs.map((club) => (
          <AdminRow key={club.id} title={club.name} details={[club.email]}>
            <Button
              variant="ghost"
              onClick={() => handleRemove(club)}
              disabled={removingId === club.id}
            >
              Remove<span className="visually-hidden"> {club.name}</span>
            </Button>
          </AdminRow>
        ))}
      </AdminList>
    </section>
  );
}
