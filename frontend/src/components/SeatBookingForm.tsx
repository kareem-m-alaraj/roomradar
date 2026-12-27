import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router";
import { createBooking } from "../api";
import {
  CLOSES_AT,
  getLastBookingDay,
  MAX_BOOKING_HOURS,
  MAX_DAYS_AHEAD,
  OPENS_AT,
  validateSlot,
} from "../bookingRules";
import type { BookingSlot, SlotErrors } from "../bookingRules";
import { describeDay, getCampusNow, toUtc } from "../campusTime";
import { useMyBookings } from "../hooks/useMyBookings";
import { useToast } from "../hooks/useToast";
import type { Room } from "../types";
import Button from "./Button";
import ErrorMessage from "./ErrorMessage";
import styles from "./SeatBookingForm.module.css";

type SeatBookingFormProps = {
  room: Room;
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

// BR-B01: a booking of one seat in a shared room
export default function SeatBookingForm({ room, slot, onSlotChange }: SeatBookingFormProps) {
  const { reload: reloadMyBookings } = useMyBookings();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [fieldErrors, setFieldErrors] = useState<SlotErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const today = getCampusNow().date;
  const fields: Field[] = [
    { name: "date", label: "Date", type: "date", min: today, max: getLastBookingDay(today) },
    { name: "startTime", label: "Start time", type: "time", min: OPENS_AT, max: CLOSES_AT },
    { name: "endTime", label: "End time", type: "time", min: OPENS_AT, max: CLOSES_AT },
  ];

  function handleChange(name: keyof BookingSlot, value: string) {
    onSlotChange({ ...slot, [name]: value });
    // The fields are checked together, so one change can solve the problem of another field
    setFieldErrors({});
    setSubmitError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = validateSlot(slot, getCampusNow());
    setFieldErrors(errors);
    setSubmitError(null);
    if (Object.keys(errors).length > 0) return;

    const { date, startTime, endTime } = slot;
    setIsSubmitting(true);
    const result = await createBooking({
      roomId: room.id,
      type: "seat",
      start: toUtc({ date, time: startTime }),
      end: toUtc({ date, time: endTime }),
    });
    setIsSubmitting(false);

    if (result.status === "error") {
      setSubmitError(result.message);
      return;
    }
    showToast(
      "success",
      `Your seat in ${room.name} is booked for ${describeDay(date)}, ${startTime}–${endTime}.`,
    );
    reloadMyBookings();
    navigate("/my-bookings");
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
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
              onChange={(event) => handleChange(name, event.target.value)}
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

      {submitError && <ErrorMessage message={submitError} />}

      <Button type="submit" isLoading={isSubmitting}>
        {isSubmitting ? "Booking…" : "Book a seat"}
      </Button>
    </form>
  );
}
