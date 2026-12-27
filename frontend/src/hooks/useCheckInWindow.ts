import { CHECK_IN_WINDOW_MINUTES } from "../config";
import type { Booking } from "../types";
import { useCountdown } from "./useCountdown";

const MINUTE = 60_000;

export function getCheckInDeadline(booking: Booking): string {
  const start = new Date(booking.start).getTime();
  return new Date(start + CHECK_IN_WINDOW_MINUTES * MINUTE).toISOString();
}

// BR-B08: check-in is open from the start of a booking until 15 minutes later.
// The server decides in the end; this only decides what the page shows.
export function useCheckInWindow(booking: Booking | null) {
  const activeBooking = booking?.status === "active" ? booking : null;
  const secondsToStart = useCountdown(activeBooking ? activeBooking.start : null);
  const secondsLeft = useCountdown(activeBooking ? getCheckInDeadline(activeBooking) : null);
  return {
    hasStarted: activeBooking !== null && secondsToStart === 0,
    isOpen: activeBooking !== null && secondsToStart === 0 && secondsLeft > 0,
    secondsLeft,
  };
}
