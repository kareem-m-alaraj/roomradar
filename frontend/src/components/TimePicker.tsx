import { useId } from "react";
import { getCampusNow } from "../campusTime";
import type { CampusTime } from "../campusTime";
import { CLOSING_HOUR, OPENING_HOUR } from "../config";
import Button from "./Button";
import styles from "./TimePicker.module.css";

type TimePickerProps = {
  value: CampusTime | null; // null means now
  onChange: (value: CampusTime | null) => void;
};

const NOW_OPTION = "now";

// Every half hour while the campus is open: "08:00", "08:30" … "19:30"
const TIMES = Array.from({ length: (CLOSING_HOUR - OPENING_HOUR) * 2 }, (_, index) => {
  const hour = String(OPENING_HOUR + Math.floor(index / 2)).padStart(2, "0");
  return `${hour}:${index % 2 === 0 ? "00" : "30"}`;
});

// BR-F01: shows the rooms now or at a chosen time
export default function TimePicker({ value, onChange }: TimePickerProps) {
  const dayId = useId();
  const timeId = useId();
  const today = getCampusNow().date;

  function handleDayChange(date: string) {
    if (date === "") onChange(null); // the field was cleared
    else onChange({ date, time: value?.time ?? TIMES[0] });
  }

  function handleTimeChange(time: string) {
    onChange(time === NOW_OPTION ? null : { date: value?.date ?? today, time });
  }

  return (
    <div className={styles.timePicker} role="group" aria-label="Choose when to look for a room">
      <div className={styles.field}>
        <label htmlFor={dayId}>Day</label>
        <input
          id={dayId}
          className={styles.input}
          type="date"
          min={today}
          value={value?.date ?? today}
          onChange={(event) => handleDayChange(event.target.value)}
        />
      </div>
      <div className={styles.field}>
        <label htmlFor={timeId}>Time</label>
        <select
          id={timeId}
          className={styles.input}
          value={value?.time ?? NOW_OPTION}
          onChange={(event) => handleTimeChange(event.target.value)}
        >
          <option value={NOW_OPTION}>Now</option>
          {TIMES.map((time) => (
            <option key={time} value={time}>
              {time}
            </option>
          ))}
        </select>
      </div>
      {value && (
        <Button variant="ghost" onClick={() => onChange(null)}>
          Back to now
        </Button>
      )}
    </div>
  );
}
