import { useState } from "react";
import { Link } from "react-router";
import { describeDay } from "../campusTime";
import { CLASS_KIND_LABELS } from "../roomLabels";
import { DAYS, PERIOD_LABELS } from "../scheduleForm";
import type { Room, ScheduleEntry } from "../types";
import Button from "./Button";
import Card from "./Card";
import styles from "./TimetableTable.module.css";

type TimetableTableProps = {
  caption: string; // tells screen readers what the table is about
  entries: ScheduleEntry[]; // filtered and sorted
  rooms: Room[];
};

const PAGE_SIZE = 20; // a period has hundreds of classes

function describeEntryDay({ dayOfWeek, date }: ScheduleEntry): string {
  if (date !== null) return describeDay(date);
  return DAYS.find(({ value }) => value === dayOfWeek)?.label ?? "";
}

// "Lecture" or "Tutorial". For an exam it is more useful to know if it's a midterm or a final.
function describeType({ kind, period }: ScheduleEntry): string {
  return kind === "exam" ? PERIOD_LABELS[period] : CLASS_KIND_LABELS[kind];
}

// On a phone every row becomes a small block, so nobody has to scroll sideways
export default function TimetableTable({ caption, entries, rooms }: TimetableTableProps) {
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const hiddenCount = entries.length - visibleCount;

  return (
    <>
      <Card className={styles.card}>
        <table className={styles.table}>
          <caption className="visually-hidden">{caption}</caption>
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col">Time</th>
              <th scope="col">Course</th>
              <th scope="col">Type</th>
              <th scope="col">Room</th>
            </tr>
          </thead>
          <tbody>
            {entries.slice(0, visibleCount).map((entry) => (
              <tr key={entry.id}>
                <td className={styles.day}>{describeEntryDay(entry)}</td>
                <td className={styles.time}>
                  {entry.startTime}–{entry.endTime}
                </td>
                <th scope="row" className={styles.course}>
                  {entry.title}
                  <span className={styles.details}>
                    {entry.courseCode}
                    {entry.lecturer && `, ${entry.lecturer}`}
                  </span>
                </th>
                <td className={styles.type}>{describeType(entry)}</td>
                <td className={styles.room}>
                  <Link to={`/rooms/${entry.roomId}`}>
                    {rooms.find((room) => room.id === entry.roomId)?.name ?? "Unknown room"}
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      {hiddenCount > 0 && (
        <Button variant="secondary" onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}>
          Show more ({hiddenCount} left)
        </Button>
      )}
    </>
  );
}
