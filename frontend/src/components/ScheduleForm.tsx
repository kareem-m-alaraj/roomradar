import { useId, useState } from "react";
import type { FormEvent } from "react";
import { CLASS_KIND_LABELS } from "../roomLabels";
import {
  DAYS,
  getEmptyEntry,
  PERIOD_LABELS,
  PERIODS,
  toNewScheduleEntry,
  toScheduleFormValues,
  validateScheduleEntry,
} from "../scheduleForm";
import type { ScheduleFormErrors, ScheduleFormValues } from "../scheduleForm";
import type { ClassKind, NewScheduleEntry, Room, ScheduleEntry, SchedulePeriod } from "../types";
import Button from "./Button";
import ErrorMessage from "./ErrorMessage";
import FormField from "./FormField";
import styles from "./ScheduleForm.module.css";

type ScheduleFormProps = {
  entry: ScheduleEntry | null; // the class to edit; null for a new one
  defaultPeriod: SchedulePeriod;
  defaultRoomId: string;
  rooms: Room[];
  isSaving: boolean;
  saveError: string | null;
  onSave: (entry: NewScheduleEntry) => void;
  onCancel: () => void;
};

const KINDS = Object.keys(CLASS_KIND_LABELS) as ClassKind[];

export default function ScheduleForm({
  entry,
  defaultPeriod,
  defaultRoomId,
  rooms,
  isSaving,
  saveError,
  onSave,
  onCancel,
}: ScheduleFormProps) {
  const id = useId();
  const [values, setValues] = useState<ScheduleFormValues>(
    entry ? toScheduleFormValues(entry) : getEmptyEntry(defaultPeriod, defaultRoomId),
  );
  const [errors, setErrors] = useState<ScheduleFormErrors>({});

  function change(changes: Partial<ScheduleFormValues>) {
    setValues((prev) => ({ ...prev, ...changes }));
    setErrors({});
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const newErrors = validateScheduleEntry(values);
    setErrors(newErrors);
    if (Object.keys(newErrors).length === 0) onSave(toNewScheduleEntry(values));
  }

  // The attributes that connect a control to its label and its error message
  function getFieldProps(name: keyof ScheduleFormValues) {
    return {
      id: `${id}-${name}`,
      disabled: isSaving,
      "aria-invalid": errors[name] !== undefined,
      "aria-describedby": `${id}-${name}-error`,
    };
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <p className={styles.note}>Bookings that clash with this class are cancelled.</p>

      <div className={styles.fields}>
        <FormField id={`${id}-courseCode`} label="Course code" error={errors.courseCode}>
          <input
            {...getFieldProps("courseCode")}
            placeholder="CS412"
            value={values.courseCode}
            onChange={(event) => change({ courseCode: event.target.value })}
          />
        </FormField>
        <FormField id={`${id}-title`} label="Title" error={errors.title}>
          <input
            {...getFieldProps("title")}
            placeholder="Web Application Development"
            value={values.title}
            onChange={(event) => change({ title: event.target.value })}
          />
        </FormField>
        <FormField id={`${id}-roomId`} label="Room" error={errors.roomId}>
          <select
            {...getFieldProps("roomId")}
            value={values.roomId}
            onChange={(event) => change({ roomId: event.target.value })}
          >
            <option value="" disabled>
              Choose a room
            </option>
            {rooms.map((room) => (
              <option key={room.id} value={room.id}>
                {room.name}
              </option>
            ))}
          </select>
        </FormField>
        <FormField id={`${id}-kind`} label="Kind">
          <select
            {...getFieldProps("kind")}
            value={values.kind}
            onChange={(event) => change({ kind: event.target.value as ClassKind })}
          >
            {KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {CLASS_KIND_LABELS[kind]}
              </option>
            ))}
          </select>
        </FormField>
        <FormField id={`${id}-period`} label="Period">
          <select
            {...getFieldProps("period")}
            value={values.period}
            onChange={(event) => change({ period: event.target.value as SchedulePeriod })}
          >
            {PERIODS.map((period) => (
              <option key={period} value={period}>
                {PERIOD_LABELS[period]}
              </option>
            ))}
          </select>
        </FormField>
        <FormField id={`${id}-isWeekly`} label="Repeats">
          <select
            {...getFieldProps("isWeekly")}
            value={values.isWeekly ? "weekly" : "once"}
            onChange={(event) => change({ isWeekly: event.target.value === "weekly" })}
          >
            <option value="weekly">Every week</option>
            <option value="once">Only once</option>
          </select>
        </FormField>
      </div>

      {values.isWeekly ? (
        <FormField id={`${id}-dayOfWeek`} label="Day" error={errors.dayOfWeek}>
          <select
            {...getFieldProps("dayOfWeek")}
            value={values.dayOfWeek}
            onChange={(event) => change({ dayOfWeek: event.target.value })}
          >
            <option value="" disabled>
              Choose a day
            </option>
            {DAYS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </FormField>
      ) : (
        <FormField id={`${id}-date`} label="Date" error={errors.date}>
          <input
            {...getFieldProps("date")}
            type="date"
            value={values.date}
            onChange={(event) => change({ date: event.target.value })}
          />
        </FormField>
      )}

      <div className={styles.times}>
        <FormField id={`${id}-startTime`} label="Start time" error={errors.startTime}>
          <input
            {...getFieldProps("startTime")}
            type="time"
            value={values.startTime}
            onChange={(event) => change({ startTime: event.target.value })}
          />
        </FormField>
        <FormField id={`${id}-endTime`} label="End time" error={errors.endTime}>
          <input
            {...getFieldProps("endTime")}
            type="time"
            value={values.endTime}
            onChange={(event) => change({ endTime: event.target.value })}
          />
        </FormField>
      </div>

      <FormField id={`${id}-lecturer`} label="Lecturer (optional)">
        <input
          {...getFieldProps("lecturer")}
          value={values.lecturer}
          onChange={(event) => change({ lecturer: event.target.value })}
        />
      </FormField>

      {/* On a phone the marked fields can be above the visible part of the form */}
      {Object.keys(errors).length > 0 && <ErrorMessage message="Please check the marked fields." />}
      {saveError && <ErrorMessage message={saveError} />}

      <div className={styles.buttons}>
        <Button type="submit" isLoading={isSaving}>
          {isSaving ? "Saving…" : entry ? "Save changes" : "Add class"}
        </Button>
        <Button variant="ghost" onClick={onCancel} disabled={isSaving}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
