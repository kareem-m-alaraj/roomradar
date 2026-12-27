import ButtonLink from "../components/ButtonLink";
import Card from "../components/Card";
import { useAuth } from "../hooks/useAuth";
import type { Role } from "../types";
import styles from "./ProfilePage.module.css";

const ROLE_LABELS: Record<Role, string> = { student: "Student", club: "Club", admin: "Admin" };

export default function ProfilePage() {
  const { user } = useAuth();

  // RequireAuth only shows this page to signed-in users, but TypeScript can't know that
  if (!user) return null;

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
          <ButtonLink to="/change-password" variant="secondary" className={styles.passwordLink}>
            Change password
          </ButtonLink>
        </section>
      </Card>
    </div>
  );
}
