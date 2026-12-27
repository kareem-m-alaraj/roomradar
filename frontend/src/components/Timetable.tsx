import { compareEntries } from "../scheduleForm";
import { filterEntries } from "../timetable";
import type { TimetableFilterValues } from "../timetable";
import type { Room, ScheduleEntry } from "../types";
import Button from "./Button";
import Card from "./Card";
import EmptyState from "./EmptyState";
import ErrorMessage from "./ErrorMessage";
import Skeleton from "./Skeleton";
import styles from "./Timetable.module.css";
import TimetableTable from "./TimetableTable";

type TimetableProps = {
  caption: string;
  itemName: { one: string; many: string }; // "class" and "classes"
  entries: ScheduleEntry[]; // everything there is, before filtering
  rooms: Room[];
  filters: TimetableFilterValues;
  isLoading: boolean;
  error: string | null;
  emptyTitle: string; // for when there are no entries at all
  emptyMessage: string;
  onRetry: () => void;
  onClearFilters: () => void;
};

const SKELETON_IDS = [1, 2, 3, 4, 5, 6];

// The loading, error, empty and filled state of the schedule page and the exams page
export default function Timetable({
  caption,
  itemName,
  entries,
  rooms,
  filters,
  isLoading,
  error,
  emptyTitle,
  emptyMessage,
  onRetry,
  onClearFilters,
}: TimetableProps) {
  const matches = filterEntries(entries, filters).sort(compareEntries);
  const isReady = !isLoading && !error;

  function renderContent() {
    if (isLoading) {
      return (
        <Card>
          <div className={styles.loading} role="status">
            <span className="visually-hidden">Loading the {itemName.many}</span>
            {SKELETON_IDS.map((id) => (
              <Skeleton key={id} height="3rem" />
            ))}
          </div>
        </Card>
      );
    }
    if (error) return <ErrorMessage message={error} onRetry={onRetry} />;
    if (entries.length === 0) {
      return <EmptyState icon="book" title={emptyTitle} message={emptyMessage} />;
    }
    if (matches.length === 0) {
      return (
        <EmptyState
          icon="book"
          title={`No ${itemName.many} match these filters`}
          message="Try another room or day, or show everything again."
        >
          <Button variant="secondary" onClick={onClearFilters}>
            Clear filters
          </Button>
        </EmptyState>
      );
    }
    // The key makes a new table for other filters, so it starts with the first rows again
    return (
      <TimetableTable
        key={JSON.stringify(filters)}
        caption={caption}
        entries={matches}
        rooms={rooms}
      />
    );
  }

  return (
    <section className={styles.timetable} aria-label={caption}>
      {/* Always on the page, so screen readers hear the new number after a filter changes */}
      <p className={styles.count} aria-live="polite">
        {isReady &&
          matches.length > 0 &&
          `${matches.length} ${matches.length === 1 ? itemName.one : itemName.many}`}
      </p>
      {renderContent()}
    </section>
  );
}
