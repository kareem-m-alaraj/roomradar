import { useState } from "react";
import {
  createScheduleEntry,
  deleteScheduleEntry,
  getRooms,
  getSchedule,
  getSettings,
  updateScheduleEntry,
} from "../api";
import { describeDay } from "../campusTime";
import { useFetch } from "../hooks/useFetch";
import { useToast } from "../hooks/useToast";
import { CLASS_KIND_LABELS } from "../roomLabels";
import {
  compareEntries,
  DAYS,
  describeCancelled,
  PERIOD_LABELS,
  PERIODS,
} from "../scheduleForm";
import type { NewScheduleEntry, ScheduleEntry, SchedulePeriod } from "../types";
import AdminList from "./AdminList";
import AdminRow from "./AdminRow";
import styles from "./AdminSchedule.module.css";
import Button from "./Button";
import FormField from "./FormField";
import FormModal from "./FormModal";
import PeriodSwitch from "./PeriodSwitch";
import ScheduleForm from "./ScheduleForm";

const ALL = ""; // the value of "All rooms" and "All days"
const PAGE_SIZE = 20; // a period has hundreds of classes

// BR-S02, BR-S05: manage the classes and switch between normal, midterm and final
export default function AdminSchedule() {
  const { showToast } = useToast();
  const [chosenPeriod, setChosenPeriod] = useState<SchedulePeriod | null>(null); // null: the current one
  const [roomId, setRoomId] = useState(ALL);
  const [day, setDay] = useState(ALL);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editedEntry, setEditedEntry] = useState<ScheduleEntry | null>(null); // null while adding
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const settings = useFetch(getSettings, []);
  const rooms = useFetch(() => getRooms(), []);
  const schedule = useFetch(
    () =>
      getSchedule({
        period: chosenPeriod ?? undefined, // the server uses the current period by default
        roomId: roomId === ALL ? undefined : Number(roomId),
        dayOfWeek: day === ALL ? undefined : Number(day),
      }),
    [chosenPeriod, roomId, day],
  );

  const period = chosenPeriod ?? settings.data?.currentPeriod ?? "normal";
  const error = settings.error ?? rooms.error ?? schedule.error;
  const entries = [...(schedule.data ?? [])].sort(compareEntries);

  function getRoomName(id: number): string {
    return rooms.data?.find((room) => room.id === id)?.name ?? "Unknown room";
  }

  function describeTime({ dayOfWeek, date, startTime, endTime }: ScheduleEntry): string {
    const dayName =
      date === null ? DAYS.find(({ value }) => value === dayOfWeek)?.label : describeDay(date);
    return `${dayName}, ${startTime}–${endTime}`;
  }

  function describeEntry(entry: ScheduleEntry): string[] {
    const lines = [`${describeTime(entry)}, ${getRoomName(entry.roomId)}`];
    return entry.lecturer ? [...lines, entry.lecturer] : lines;
  }

  function reloadAll() {
    settings.reload();
    rooms.reload();
    schedule.reload();
  }

  function openForm(entry: ScheduleEntry | null) {
    setEditedEntry(entry);
    setSaveError(null);
    setIsFormOpen(true);
  }

  async function handleSave(entry: NewScheduleEntry) {
    setIsSaving(true);
    setSaveError(null);
    const result = editedEntry
      ? await updateScheduleEntry(editedEntry.id, entry)
      : await createScheduleEntry(entry);
    setIsSaving(false);
    if (result.status === "error") {
      setSaveError(result.message); // the form stays open with everything that was typed
      return;
    }
    setIsFormOpen(false);
    const action = editedEntry ? "updated" : "added";
    const cancelled = describeCancelled(result.data.cancelledBookings);
    showToast("success", `${entry.courseCode} has been ${action}. ${cancelled}`);
    schedule.reload();
  }

  async function handleDelete(entry: ScheduleEntry) {
    const name = `${entry.courseCode} on ${describeTime(entry)}`;
    if (!confirm(`Delete ${name}? This can't be undone.`)) return;
    setDeletingId(entry.id);
    const result = await deleteScheduleEntry(entry.id);
    setDeletingId(null);
    if (result.status === "success") showToast("success", `${name} has been deleted.`);
    else showToast("error", result.message);
    schedule.reload(); // after an error too: another admin may have deleted it already
  }

  return (
    <section className={styles.section} aria-labelledby="schedule-heading">
      <header className={styles.header}>
        <h2 id="schedule-heading">Schedule</h2>
        <Button onClick={() => openForm(null)} disabled={!rooms.data || !settings.data}>
          Add a class
        </Button>
      </header>

      {settings.data && (
        <PeriodSwitch
          currentPeriod={settings.data.currentPeriod}
          onSwitched={(newPeriod) => {
            setChosenPeriod(newPeriod);
            setVisibleCount(PAGE_SIZE);
            settings.reload();
          }}
        />
      )}

      <div className={styles.filters}>
        <FormField id="schedule-period" label="Show period">
          <select
            id="schedule-period"
            value={period}
            onChange={(event) => {
              setChosenPeriod(event.target.value as SchedulePeriod);
              setVisibleCount(PAGE_SIZE);
            }}
          >
            {PERIODS.map((option) => (
              <option key={option} value={option}>
                {PERIOD_LABELS[option]}
              </option>
            ))}
          </select>
        </FormField>
        <FormField id="schedule-room" label="Show room">
          <select
            id="schedule-room"
            value={roomId}
            onChange={(event) => {
              setRoomId(event.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
          >
            <option value={ALL}>All rooms</option>
            {rooms.data?.map((room) => (
              <option key={room.id} value={room.id}>
                {room.name}
              </option>
            ))}
          </select>
        </FormField>
        <FormField id="schedule-day" label="Show day">
          <select
            id="schedule-day"
            value={day}
            onChange={(event) => {
              setDay(event.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
          >
            <option value={ALL}>All days</option>
            {DAYS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </FormField>
      </div>

      <AdminList
        // After an error the old classes may not belong to the chosen filters
        isLoaded={schedule.data !== null && rooms.data !== null && settings.data !== null && !error}
        loading={schedule.loading || rooms.loading || settings.loading}
        error={error}
        onRetry={reloadAll}
        emptyMessage={entries.length === 0 ? "No classes found." : null}
      >
        {entries.slice(0, visibleCount).map((entry) => (
          <AdminRow
            key={entry.id}
            title={`${entry.courseCode} ${entry.title}`}
            label={CLASS_KIND_LABELS[entry.kind]}
            details={describeEntry(entry)}
          >
            <Button
              variant="secondary"
              onClick={() => openForm(entry)}
              disabled={deletingId === entry.id}
            >
              Edit<span className="visually-hidden"> {entry.courseCode}, {describeTime(entry)}</span>
            </Button>
            <Button
              variant="ghost"
              onClick={() => handleDelete(entry)}
              disabled={deletingId === entry.id}
            >
              Delete
              <span className="visually-hidden"> {entry.courseCode}, {describeTime(entry)}</span>
            </Button>
          </AdminRow>
        ))}
      </AdminList>
      {!error && entries.length > visibleCount && (
        <Button variant="secondary" onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}>
          Show more ({entries.length - visibleCount} left)
        </Button>
      )}

      <FormModal
        title={editedEntry ? `Edit ${editedEntry.courseCode}` : "Add a class"}
        isOpen={isFormOpen}
        isSaving={isSaving}
        onClose={() => setIsFormOpen(false)}
      >
        <ScheduleForm
          entry={editedEntry}
          defaultPeriod={period}
          defaultRoomId={roomId}
          rooms={rooms.data ?? []}
          isSaving={isSaving}
          saveError={saveError}
          onSave={handleSave}
          onCancel={() => setIsFormOpen(false)}
        />
      </FormModal>
    </section>
  );
}
