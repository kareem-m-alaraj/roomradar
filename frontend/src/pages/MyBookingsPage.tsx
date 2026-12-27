import { useState } from "react";
import { cancelBooking } from "../api";
import type { BookingWithRoom } from "../api";
import { describeCampusTime, toCampusTime } from "../campusTime";
import BookingCard from "../components/BookingCard";
import ButtonLink from "../components/ButtonLink";
import Card from "../components/Card";
import EmptyState from "../components/EmptyState";
import ErrorMessage from "../components/ErrorMessage";
import NotificationSettings from "../components/NotificationSettings";
import Skeleton from "../components/Skeleton";
import { useMyBookings } from "../hooks/useMyBookings";
import { useToast } from "../hooks/useToast";
import styles from "./MyBookingsPage.module.css";

const SKELETON_IDS = [1, 2, 3];

// The server ends a booking by changing its status, so the status decides and not the clock.
// That way a cancelled booking for next week is not upcoming any more.
function isUpcoming({ status }: BookingWithRoom): boolean {
  return status === "active" || status === "checked-in";
}

export default function MyBookingsPage() {
  const { bookings, loading, error, reload } = useMyBookings();
  const { showToast } = useToast();
  const [cancellingId, setCancellingId] = useState<number | null>(null);

  async function handleCancel({ id, room, start }: BookingWithRoom) {
    const time = describeCampusTime(toCampusTime(start));
    if (!confirm(`Cancel your booking of ${room.name} on ${time}? This can't be undone.`)) return;
    setCancellingId(id);
    const result = await cancelBooking(id);
    setCancellingId(null);
    if (result.status === "success") showToast("success", "Your booking has been cancelled.");
    else showToast("error", result.message);
    reload(); // after an error too: the booking may have started in the meantime
  }

  function renderBookings() {
    if (!bookings) {
      if (error && !loading) return <ErrorMessage message={error} onRetry={reload} />;
      return (
        <div className={styles.list} role="status">
          <span className="visually-hidden">Loading your bookings</span>
          {SKELETON_IDS.map((id) => (
            <Card key={id}>
              <Skeleton height="6rem" />
            </Card>
          ))}
        </div>
      );
    }
    if (bookings.length === 0) {
      return (
        <EmptyState
          icon="bookmark"
          title="No bookings yet"
          message="Find a free room and book it. Your bookings will be listed here."
        >
          <ButtonLink to="/">Find a room</ButtonLink>
        </EmptyState>
      );
    }

    // ISO times can be compared as text. filter() makes a new array, so sort() is safe here.
    const upcoming = bookings
      .filter(isUpcoming)
      .sort((a, b) => a.start.localeCompare(b.start)); // the next one first
    const past = bookings
      .filter((booking) => !isUpcoming(booking))
      .sort((a, b) => b.start.localeCompare(a.start)); // the latest one first
    return (
      <>
        <section className={styles.section} aria-labelledby="upcoming-heading">
          <h2 id="upcoming-heading">Upcoming</h2>
          {upcoming.length === 0 && (
            <p className={styles.empty}>You have no upcoming bookings.</p>
          )}
          <ul className={styles.list}>
            {upcoming.map((booking) => (
              <li key={booking.id}>
                <BookingCard
                  booking={booking}
                  isCancelling={cancellingId === booking.id}
                  onCancel={() => handleCancel(booking)}
                />
              </li>
            ))}
          </ul>
        </section>
        <section className={styles.section} aria-labelledby="past-heading">
          <h2 id="past-heading">Past and cancelled</h2>
          {past.length === 0 && <p className={styles.empty}>You have no past bookings.</p>}
          <ul className={styles.list}>
            {past.map((booking) => (
              <li key={booking.id}>
                <BookingCard booking={booking} />
              </li>
            ))}
          </ul>
        </section>
      </>
    );
  }

  return (
    <div className={styles.page}>
      <h1>My bookings</h1>
      <NotificationSettings />
      {bookings && error && (
        <ErrorMessage
          message="Live updates are paused, so this list may be out of date."
          onRetry={reload}
        />
      )}
      {renderBookings()}
    </div>
  );
}
