import { useEffect } from "react";
import { getCheckInDeadline, useCheckInWindow } from "../hooks/useCheckInWindow";
import { useMyBookings } from "../hooks/useMyBookings";
import { showNotification } from "../notifications";
import Button from "./Button";
import styles from "./CheckInBanner.module.css";
import Icon from "./Icon";

// 125 seconds becomes "2:05"
function formatCountdown(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

// BR-B08: asks on every page to confirm a booking that has just started
export default function CheckInBanner() {
  const { bookings, checkIn, checkingInId } = useMyBookings();
  // The earliest booking that still waits for a check-in
  const booking =
    bookings
      ?.filter(({ status }) => status === "active")
      .sort((a, b) => a.start.localeCompare(b.start))
      .find((candidate) => new Date(getCheckInDeadline(candidate)) > new Date()) ?? null;
  const { isOpen, secondsLeft } = useCheckInWindow(booking);
  const openId = isOpen && booking ? booking.id : null;
  const roomName = booking?.room.name ?? "";

  // Appears once when check-in opens, and goes away after the check-in or when the time is up
  useEffect(() => {
    if (openId === null) return;
    return showNotification(
      `Check in to ${roomName}`,
      "Your booking has started. Open the website to confirm that you're there.",
      `check-in-${openId}`,
    );
  }, [openId, roomName]);

  if (!isOpen || !booking) return null;
  return (
    <section className={styles.banner} aria-label="Check-in">
      <div className={styles.content}>
        <Icon name="hourglass" />
        {/* Only this text is read out. The countdown is separate, or it would be read every second. */}
        <p className={styles.message} role="alert">
          Your booking of <strong>{roomName}</strong> has started. Check in, or it will be released.
        </p>
        <p className={styles.countdown} role="timer" aria-label="Time left to check in">
          {formatCountdown(secondsLeft)}
        </p>
        <Button isLoading={checkingInId === booking.id} onClick={() => checkIn(booking.id)}>
          Check in
        </Button>
      </div>
    </section>
  );
}
