import { Link } from "react-router";
import type { BookingWithRoom } from "../api";
import { describeDay, toCampusTime } from "../campusTime";
import { getCheckInDeadline, useCheckInWindow } from "../hooks/useCheckInWindow";
import { useMyBookings } from "../hooks/useMyBookings";
import type { GroupPurpose } from "../types";
import BookingBadge from "./BookingBadge";
import styles from "./BookingCard.module.css";
import Button from "./Button";
import Card from "./Card";

type BookingCardProps = {
  booking: BookingWithRoom;
  isCancelling?: boolean;
  onCancel?: () => void; // left out for past bookings
};

const PURPOSE_LABELS: Record<GroupPurpose, string> = {
  "group-study": "group study",
  "club-meeting": "a club meeting",
  "official": "an official event",
};

function describeBooking({ type, purpose, groupSize }: BookingWithRoom): string {
  if (type === "seat") return "One seat";
  return `Whole room${purpose ? ` for ${PURPOSE_LABELS[purpose]}` : ""}, ${groupSize ?? 0} people`;
}

export default function BookingCard({ booking, isCancelling, onCancel }: BookingCardProps) {
  const { room } = booking;
  const start = toCampusTime(booking.start);
  const end = toCampusTime(booking.end);
  const { checkIn, checkingInId } = useMyBookings();
  const { hasStarted, isOpen } = useCheckInWindow(booking);
  return (
    <Card className={styles.bookingCard}>
      <div className={styles.header}>
        <h3>
          <Link to={`/rooms/${room.id}`}>{room.name}</Link>
        </h3>
        <BookingBadge status={booking.status} />
      </div>
      <p className={styles.time}>
        {describeDay(start.date)}, {start.time}–{end.time}
      </p>
      <p className={styles.details}>
        {describeBooking(booking)}
        {room.description && `, ${room.description}`}
      </p>
      {booking.status === "active" && (
        <p className={styles.details}>
          Check in between {start.time} and {toCampusTime(getCheckInDeadline(booking)).time}, or the
          booking will be released.
        </p>
      )}
      {isOpen && (
        <Button
          className={styles.action}
          aria-label={`Check in to ${room.name}`}
          isLoading={checkingInId === booking.id}
          onClick={() => checkIn(booking.id)}
        >
          Check in
        </Button>
      )}
      {/* BR-B07: a booking can be cancelled until it starts */}
      {onCancel && booking.status === "active" && !hasStarted && (
        <Button
          variant="secondary"
          className={styles.action}
          aria-label={`Cancel the booking of ${room.name}`}
          isLoading={isCancelling}
          onClick={onCancel}
        >
          Cancel booking
        </Button>
      )}
    </Card>
  );
}
