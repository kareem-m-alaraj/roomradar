import { CLASS_KIND_LABELS } from "../roomLabels";
import type { ScheduleEntry } from "../types";
import styles from "./RoomSchedule.module.css";

type RoomScheduleProps = {
  entries: ScheduleEntry[];
  time: string; // "HH:mm": the class that takes place at this time is marked
};

export default function RoomSchedule({ entries, time }: RoomScheduleProps) {
  if (entries.length === 0) {
    return <p className={styles.empty}>No classes in this room on this day.</p>;
  }
  return (
    <ol className={styles.schedule}>
      {entries.map((entry) => {
        // "09:00" and "11:50" can be compared as text, because they always have two digits
        const isRunning = entry.startTime <= time && time < entry.endTime;
        return (
          <li key={entry.id} className={`${styles.entry} ${isRunning ? styles.running : ""}`}>
            <p className={styles.time}>
              {entry.startTime}–{entry.endTime}
            </p>
            <div>
              <h3 className={styles.title}>{entry.title}</h3>
              <p className={styles.details}>
                {CLASS_KIND_LABELS[entry.kind]}, {entry.courseCode}
                {entry.lecturer && `, ${entry.lecturer}`}
              </p>
              {isRunning && <p className={styles.runningLabel}>In class at {time}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
