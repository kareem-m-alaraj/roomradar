import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { checkInBooking, getMyBookings } from "../api";
import type { BookingWithRoom } from "../api";
import { STATUS_POLL_SECONDS } from "../config";
import { useAuth } from "../hooks/useAuth";
import { useFetch } from "../hooks/useFetch";
import { MyBookingsContext } from "../hooks/useMyBookings";
import { useToast } from "../hooks/useToast";
import type { FetchResult } from "../types";

const SIGNED_OUT: FetchResult<BookingWithRoom[] | null> = { status: "success", data: null };

// The check-in banner and the My bookings page show the same bookings, so they are loaded once,
// here. A check-in in one of them is then visible in the other at once.
export default function MyBookingsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const userId = user?.id;
  const { data, loading, error, reload } = useFetch<BookingWithRoom[] | null>(
    async () => (userId === undefined ? SIGNED_OUT : getMyBookings()),
    [userId],
  );
  const [checkingInId, setCheckingInId] = useState<number | null>(null);

  // A class that moves can cancel a booking (BR-B11), so the list stays up to date by itself
  useEffect(() => {
    if (userId === undefined) return;
    const timerId = setInterval(reload, STATUS_POLL_SECONDS * 1000);
    return () => clearInterval(timerId);
  }, [userId, reload]);

  const checkIn = useCallback(
    async (id: number) => {
      setCheckingInId(id);
      const result = await checkInBooking(id);
      setCheckingInId(null);
      if (result.status === "success") showToast("success", "You're checked in. Enjoy your time!");
      else showToast("error", result.message);
      reload();
    },
    [reload, showToast],
  );

  const bookings = userId === undefined ? null : data;
  const value = useMemo(
    () => ({ bookings, loading, error, reload, checkIn, checkingInId }),
    [bookings, loading, error, reload, checkIn, checkingInId],
  );

  return <MyBookingsContext value={value}>{children}</MyBookingsContext>;
}
