import { useState } from "react";
import { getRooms, getSchedule, getSettings } from "../api";
import Timetable from "../components/Timetable";
import TimetableFilters from "../components/TimetableFilters";
import { useFetch } from "../hooks/useFetch";
import { PERIOD_LABELS, PERIODS } from "../scheduleForm";
import { NO_TIMETABLE_FILTERS } from "../timetable";
import styles from "./SchedulePage.module.css";

// BR-S01: the lectures and tutorials by room, day and time
export default function SchedulePage() {
  // The period stays null until someone chooses one, which means the current period
  const [filters, setFilters] = useState(NO_TIMETABLE_FILTERS);

  const settings = useFetch(getSettings, []);
  const rooms = useFetch(() => getRooms(), []);
  // Only another period needs a new request. The room and the day are filtered in the browser.
  const schedule = useFetch(
    () => getSchedule({ period: filters.period ?? undefined }),
    [filters.period],
  );

  const period = filters.period ?? settings.data?.currentPeriod ?? "normal";
  const classes = (schedule.data ?? []).filter((entry) => entry.kind !== "exam");

  function reloadAll() {
    settings.reload();
    rooms.reload();
    schedule.reload();
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1>Schedule</h1>
        <p className={styles.intro}>Lectures and tutorials. Choose a room to see when it's in use.</p>
      </header>
      <TimetableFilters
        rooms={rooms.data ?? []}
        periods={PERIODS}
        value={{ ...filters, period }}
        onChange={setFilters}
      />
      <Timetable
        caption="Lectures and tutorials"
        itemName={{ one: "class", many: "classes" }}
        entries={classes}
        rooms={rooms.data ?? []}
        filters={filters}
        isLoading={settings.loading || rooms.loading || schedule.loading}
        error={settings.error ?? rooms.error ?? schedule.error}
        emptyTitle="No classes in this period"
        emptyMessage={`There are no lectures or tutorials in the ${PERIOD_LABELS[period].toLowerCase()} schedule. Choose another period to see its classes.`}
        onRetry={reloadAll}
        onClearFilters={() => setFilters({ ...NO_TIMETABLE_FILTERS, period: filters.period })}
      />
    </div>
  );
}
