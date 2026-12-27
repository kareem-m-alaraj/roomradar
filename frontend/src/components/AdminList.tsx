import type { ReactNode } from "react";
import styles from "./AdminList.module.css";
import Card from "./Card";
import ErrorMessage from "./ErrorMessage";
import Skeleton from "./Skeleton";

type AdminListProps = {
  isLoaded: boolean; // false until there is something to show
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  emptyMessage: string | null; // null when there is at least one row
  children: ReactNode; // the rows
};

const SKELETON_IDS = [1, 2, 3, 4];

// The loading, error, empty and filled state of a list on the admin page
export default function AdminList({
  isLoaded,
  loading,
  error,
  onRetry,
  emptyMessage,
  children,
}: AdminListProps) {
  if (!isLoaded && (loading || !error)) {
    return (
      <Card>
        <div className={styles.loading} role="status">
          <span className="visually-hidden">Loading the list</span>
          {SKELETON_IDS.map((id) => (
            <Skeleton key={id} height="3.5rem" />
          ))}
        </div>
      </Card>
    );
  }
  return (
    <>
      {error && <ErrorMessage message={error} onRetry={onRetry} />}
      {isLoaded && (
        <Card className={styles.card} aria-busy={loading}>
          {emptyMessage && <p className={styles.empty}>{emptyMessage}</p>}
          <ul className={styles.list}>{children}</ul>
        </Card>
      )}
    </>
  );
}
