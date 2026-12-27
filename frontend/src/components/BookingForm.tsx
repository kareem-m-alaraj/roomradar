import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router";
import { createBooking } from "../api";
import {
  CLOSES_AT,
  getLastBookingDay,
  getMinGroupSize,
  MAX_BOOKING_HOURS,
  MAX_DAYS_AHEAD,
  OPENS_AT,
  PURPOSE_BY_ROLE,
  validateGroup,
  validateSlot,
} from "../bookingRules";
import type { BookingSlot, GroupErrors, SlotErrors } from "../bookingRules";
import { describeDay, getCampusNow, toUtc } from "../campusTime";
import { useMyBookings } from "../hooks/useMyBookings";
import { useToast } from "../hooks/useToast";
import type { BookingType, GroupPurpose, NewBooking, Room, User } from "../types";
import styles from "./BookingForm.module.css";
import Button from "./Button";
import ErrorMessage from "./ErrorMessage";
import MemberEmails from "./MemberEmails";

type BookingFormProps = {
  room: Room;
  user: User;
  allowedTypes: BookingType[]; // BR-B17: at least one
  slot: BookingSlot; // kept by the page, which shows the classes of the same day
  onSlotChange: (slot: BookingSlot) => void;
};

type Field = {
  name: keyof BookingSlot;
  label: string;
  type: "date" | "time";
  min: string;
  max: string;
};

// The part of a booking that depends on its type. TypeScript doesn't allow a group on a seat.
type BookingDetails =
  | { type: "seat" }
  | (Required<Pick<NewBooking, "groupSize" | "purpose">> & {
      type: "room";
      memberEmails?: string[]; // students only
    });

const TYPE_LABELS: Record<BookingType, string> = { seat: "One seat", room: "Whole room" };

const PURPOSE_LABELS: Record<GroupPurpose, string> = {
  "group-study": "Group study",
  "club-meeting": "Club meeting",
  "official": "Official use",
};

// BR-B01: books one seat in a shared room, or the whole room for a group
export default function BookingForm({
  room,
  user,
  allowedTypes,
  slot,
  onSlotChange,
}: BookingFormProps) {
  const { reload: reloadMyBookings } = useMyBookings();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [bookingType, setBookingType] = useState<BookingType>(allowedTypes[0]);
  const [groupSize, setGroupSize] = useState("");
  const [memberEmails, setMemberEmails] = useState<string[]>([]);
  const [fieldErrors, setFieldErrors] = useState<SlotErrors & GroupErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const today = getCampusNow().date;
  const fields: Field[] = [
    { name: "date", label: "Date", type: "date", min: today, max: getLastBookingDay(today) },
    { name: "startTime", label: "Start time", type: "time", min: OPENS_AT, max: CLOSES_AT },
    { name: "endTime", label: "End time", type: "time", min: OPENS_AT, max: CLOSES_AT },
  ];

  const isWholeRoom = bookingType === "room";
  const purpose = PURPOSE_BY_ROLE[user.role];

  // The fields are checked together, so one change can solve the problem of another field
  function clearErrors() {
    setFieldErrors({});
    setSubmitError(null);
  }

  function handleSlotChange(name: keyof BookingSlot, value: string) {
    onSlotChange({ ...slot, [name]: value });
    clearErrors();
  }

  function handleTypeChange(type: BookingType) {
    setBookingType(type);
    clearErrors();
  }

  function handleGroupSizeChange(value: string) {
    setGroupSize(value);
    clearErrors();
  }

  function handleMemberEmailsChange(emails: string[]) {
    setMemberEmails(emails);
    clearErrors();
  }

  function getDetails(): BookingDetails {
    if (!isWholeRoom) return { type: "seat" };
    return {
      type: "room",
      purpose,
      groupSize: Number(groupSize),
      memberEmails: user.role === "student" ? memberEmails : undefined,
    };
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = {
      ...validateSlot(slot, getCampusNow()),
      ...(isWholeRoom && validateGroup(groupSize, memberEmails, user.role, room.capacity)),
    };
    setFieldErrors(errors);
    setSubmitError(null);
    if (Object.keys(errors).length > 0) return;

    const { date, startTime, endTime } = slot;
    setIsSubmitting(true);
    const result = await createBooking({
      roomId: room.id,
      ...getDetails(),
      start: toUtc({ date, time: startTime }),
      end: toUtc({ date, time: endTime }),
    });
    setIsSubmitting(false);

    if (result.status === "error") {
      setSubmitError(result.message);
      return;
    }
    const place = isWholeRoom ? `The whole of ${room.name}` : `Your seat in ${room.name}`;
    showToast("success", `${place} is booked for ${describeDay(date)}, ${startTime}–${endTime}.`);
    reloadMyBookings();
    navigate("/my-bookings");
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      {allowedTypes.length > 1 ? (
        <fieldset className={styles.types} disabled={isSubmitting}>
          <legend>What do you want to book?</legend>
          {allowedTypes.map((type) => (
            <label key={type} className={styles.type}>
              <input
                type="radio"
                name="bookingType"
                value={type}
                checked={bookingType === type}
                onChange={() => handleTypeChange(type)}
              />
              {TYPE_LABELS[type]}
            </label>
          ))}
        </fieldset>
      ) : (
        <p className={styles.onlyType}>{TYPE_LABELS[bookingType]}</p>
      )}

      <p className={styles.rules}>
        Between {OPENS_AT} and {CLOSES_AT} campus time, for at most {MAX_BOOKING_HOURS} hours and up
        to {MAX_DAYS_AHEAD} days ahead.
      </p>

      <div className={styles.fields}>
        {fields.map(({ name, label, type, min, max }) => (
          <div key={name} className={styles.field}>
            <label htmlFor={name}>{label}</label>
            <input
              id={name}
              type={type}
              min={min}
              max={max}
              className={styles.input}
              value={slot[name]}
              onChange={(event) => handleSlotChange(name, event.target.value)}
              disabled={isSubmitting}
              aria-invalid={fieldErrors[name] !== undefined}
              aria-describedby={`${name}-error`}
            />
            <p id={`${name}-error`} className={styles.fieldError} aria-live="polite">
              {fieldErrors[name]}
            </p>
          </div>
        ))}
      </div>

      {isWholeRoom && (
        <>
          <p>
            Purpose: <strong>{PURPOSE_LABELS[purpose]}</strong>
          </p>
          <div className={styles.field}>
            <label htmlFor="groupSize">Group size</label>
            <input
              id="groupSize"
              type="number"
              min={getMinGroupSize(user.role)}
              max={room.capacity}
              className={styles.input}
              value={groupSize}
              onChange={(event) => handleGroupSizeChange(event.target.value)}
              disabled={isSubmitting}
              aria-invalid={fieldErrors.groupSize !== undefined}
              aria-describedby="groupSize-hint groupSize-error"
            />
            <p id="groupSize-hint" className={styles.rules}>
              Everyone together, from {getMinGroupSize(user.role)} to {room.capacity} people.
            </p>
            <p id="groupSize-error" className={styles.fieldError} aria-live="polite">
              {fieldErrors.groupSize}
            </p>
          </div>
          {user.role === "student" && (
            <MemberEmails
              emails={memberEmails}
              ownEmail={user.email}
              error={fieldErrors.memberEmails}
              disabled={isSubmitting}
              onChange={handleMemberEmailsChange}
            />
          )}
        </>
      )}

      {submitError && <ErrorMessage message={submitError} />}

      <Button type="submit" isLoading={isSubmitting}>
        {isSubmitting ? "Booking…" : isWholeRoom ? "Book the whole room" : "Book a seat"}
      </Button>
    </form>
  );
}
