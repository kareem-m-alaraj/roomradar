import { useState } from "react";
import { getRooms, getSchedule } from "../api";
import Timetable from "../components/Timetable";
import TimetableFilters from "../components/TimetableFilters";
import { useFetch } from "../hooks/useFetch";
import { NO_TIMETABLE_FILTERS } from "../timetable";
import type { FetchResult, ScheduleEntry, SchedulePeriod } from "../types";
import styles from "./ExamsPage.module.css";

const EXAM_PERIODS: SchedulePeriod[] = ["midterm", "final"];

// The API gives one period at a time, so both are requested together and joined into one list
async function loadExams(): Promise<FetchResult<ScheduleEntry[]>> {
  const [midterms, finals] = await Promise.all([
    getSchedule({ kind: "exam", period: "midterm" }),
    getSchedule({ kind: "exam", period: "final" }),
  ]);
  if (midterms.status === "error") return midterms;
  if (finals.status === "error") return finals;
  return { status: "success", data: [...midterms.data, ...finals.data] };
}

// BR-A06: the midterm and final exams
export default function ExamsPage() {
  const [filters, setFilters] = useState(NO_TIMETABLE_FILTERS);
  const rooms = useFetch(() => getRooms(), []);
  const exams = useFetch(loadExams, []);

  function reloadAll() {
    rooms.reload();
    exams.reload();
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1>Exams</h1>
        <p className={styles.intro}>Midterm and final exams, with the date and the room.</p>
      </header>
      <TimetableFilters
        rooms={rooms.data ?? []}
        periods={EXAM_PERIODS}
        allPeriodsLabel="Midterm and final"
        value={filters}
        onChange={setFilters}
      />
      <Timetable
        caption="Midterm and final exams"
        itemName={{ one: "exam", many: "exams" }}
        entries={exams.data ?? []}
        rooms={rooms.data ?? []}
        filters={filters}
        isLoading={rooms.loading || exams.loading}
        error={rooms.error ?? exams.error}
        emptyTitle="No exams yet"
        emptyMessage="The midterm and final exam dates haven't been added. They will be listed here as soon as they are."
        onRetry={reloadAll}
        onClearFilters={() => setFilters(NO_TIMETABLE_FILTERS)}
      />
    </div>
  );
}
