import { createContext, useContext } from "react";
import type { BookingWithRoom } from "../api";

type MyBookingsContextValue = {
  bookings: BookingWithRoom[] | null; // null while loading, and when nobody is signed in
  loading: boolean;
  error: string | null;
  reload: () => void;
  checkIn: (id: number) => Promise<void>;
  checkingInId: number | null; // the booking that is being checked in right now
};

export const MyBookingsContext = createContext<MyBookingsContextValue | null>(null);

export function useMyBookings(): MyBookingsContextValue {
  const context = useContext(MyBookingsContext);
  if (!context) throw new Error("useMyBookings must be used inside MyBookingsProvider");
  return context;
}
