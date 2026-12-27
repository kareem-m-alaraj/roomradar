import { DAYS, PERIOD_LABELS } from "../scheduleForm";
import type { TimetableFilterValues } from "../timetable";
import type { Room, SchedulePeriod } from "../types";
import FormField from "./FormField";
import styles from "./TimetableFilters.module.css";

type TimetableFiltersProps = {
  rooms: Room[];
  periods: SchedulePeriod[];
  allPeriodsLabel?: string; // adds an option for all periods together
  value: TimetableFilterValues;
  onChange: (value: TimetableFilterValues) => void;
};

const ALL = "all";

// The filters are state of the page (lifting state up), because the table needs them too
export default function TimetableFilters({
  rooms,
  periods,
  allPeriodsLabel,
  value,
  onChange,
}: TimetableFiltersProps) {
  return (
    <section className={styles.filters} aria-label="Filters">
      <FormField id="timetable-room" label="Room">
        <select
          id="timetable-room"
          value={value.roomId ?? ALL}
          onChange={(event) =>
            onChange({
              ...value,
              roomId: event.target.value === ALL ? null : Number(event.target.value),
            })
          }
        >
          <option value={ALL}>All rooms</option>
          {rooms.map((room) => (
            <option key={room.id} value={room.id}>
              {room.name}
            </option>
          ))}
        </select>
      </FormField>
      <FormField id="timetable-day" label="Day">
        <select
          id="timetable-day"
          value={value.dayOfWeek ?? ALL}
          onChange={(event) =>
            onChange({
              ...value,
              dayOfWeek: event.target.value === ALL ? null : Number(event.target.value),
            })
          }
        >
          <option value={ALL}>All days</option>
          {DAYS.map((day) => (
            <option key={day.value} value={day.value}>
              {day.label}
            </option>
          ))}
        </select>
      </FormField>
      <FormField id="timetable-period" label="Period">
        <select
          id="timetable-period"
          value={value.period ?? ALL}
          onChange={(event) =>
            onChange({
              ...value,
              period: periods.find((period) => period === event.target.value) ?? null,
            })
          }
        >
          {allPeriodsLabel && <option value={ALL}>{allPeriodsLabel}</option>}
          {periods.map((period) => (
            <option key={period} value={period}>
              {PERIOD_LABELS[period]}
            </option>
          ))}
        </select>
      </FormField>
    </section>
  );
}
