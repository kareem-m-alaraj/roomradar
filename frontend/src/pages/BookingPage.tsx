import { useState } from "react";
import { Link, useParams } from "react-router";
import { getRoom } from "../api";
import type { RoomDetails } from "../api";
import { isBookableDay, MAX_DAYS_AHEAD } from "../bookingRules";
import type { BookingSlot } from "../bookingRules";
import { describeDay, getCampusNow, toUtc } from "../campusTime";
import BookingForm from "../components/BookingForm";
import ButtonLink from "../components/ButtonLink";
import Card from "../components/Card";
import EmptyState from "../components/EmptyState";
import ErrorMessage from "../components/ErrorMessage";
import RoomSchedule from "../components/RoomSchedule";
import Skeleton from "../components/Skeleton";
import { BOOKING_POLICY } from "../config";
import { useAuth } from "../hooks/useAuth";
import { useChosenTime } from "../hooks/useChosenTime";
import { useFetch } from "../hooks/useFetch";
import { ROOM_TYPE_LABELS } from "../roomLabels";
import type { BookingType, FetchResult, User } from "../types";
import styles from "./BookingPage.module.css";

const NOT_FOUND = "not-found";
const BOOKING_TYPES: BookingType[] = ["seat", "room"];
const HTTP_BAD_REQUEST = 400;
const HTTP_NOT_FOUND = 404;
// The API gives the classes of the day around a moment, and noon is always inside the right day
const NOON = "12:00";

// A room that doesn't exist is an answer, not a failure: trying again wouldn't help
async function loadRoom(
  id: string,
  day: string | null,
): Promise<FetchResult<RoomDetails | typeof NOT_FOUND>> {
  const roomId = Number(id);
  if (!Number.isSafeInteger(roomId)) return { status: "success", data: NOT_FOUND };
  const result = await getRoom(roomId, day ? toUtc({ date: day, time: NOON }) : undefined);
  const isMissing =
    result.status === "error" &&
    (result.httpStatus === HTTP_NOT_FOUND || result.httpStatus === HTTP_BAD_REQUEST);
  return isMissing ? { status: "success", data: NOT_FOUND } : result;
}

export default function BookingPage() {
  const { roomId = "" } = useParams();
  const { user } = useAuth();
  const { chosenTime, search } = useChosenTime();
  const [slot, setSlot] = useState<BookingSlot>({
    date: chosenTime?.date ?? getCampusNow().date,
    startTime: chosenTime?.time ?? "",
    endTime: "",
  });
  // While someone types a year, the field holds dates such as 0002-12-28. Those are not loaded.
  const day = isBookableDay(slot.date, getCampusNow().date) ? slot.date : null;
  const { data: room, loading, error, reload } = useFetch(() => loadRoom(roomId, day), [roomId, day]);

  // RequireAuth only shows this page to signed-in users, but TypeScript can't know that
  if (!user) return null;

  if (room === NOT_FOUND) {
    return (
      <EmptyState title="Room not found" message="It may have been removed, or the address is wrong.">
        <ButtonLink to={`/${search}`}>Back to all rooms</ButtonLink>
      </EmptyState>
    );
  }
  if (!room) {
    if (error && !loading) return <ErrorMessage message={error} onRetry={reload} />;
    return (
      <div className={styles.page} role="status">
        <span className="visually-hidden">Loading the room</span>
        <Skeleton width="14rem" height="2.5rem" />
        <Skeleton height="16rem" />
      </div>
    );
  }

  function renderBooking(bookedRoom: RoomDetails, signedInUser: User) {
    // BR-R06
    if (bookedRoom.isOutOfService) {
      return <p>This room is out of service, so it can't be booked.</p>;
    }
    // BR-B17
    const allowedTypes = BOOKING_TYPES.filter((type) =>
      BOOKING_POLICY[bookedRoom.type][type].includes(signedInUser.role),
    );
    if (allowedTypes.length === 0) return <p>Your account can't book this room.</p>;
    return (
      <BookingForm
        room={bookedRoom}
        user={signedInUser}
        allowedTypes={allowedTypes}
        slot={slot}
        onSlotChange={setSlot}
      />
    );
  }

  function renderClasses({ todaySchedule }: RoomDetails) {
    if (!day) {
      return (
        <p className={styles.hint}>
          Choose a day from today up to {MAX_DAYS_AHEAD} days ahead to see its classes.
        </p>
      );
    }
    // The room stays on the page while another day loads, but its old classes must not
    if (loading) return <Skeleton height="4rem" />;
    if (error) return <ErrorMessage message={error} onRetry={reload} />;
    return <RoomSchedule entries={todaySchedule} time={slot.startTime} />;
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link to={`/rooms/${room.id}${search}`}>Back to the room</Link>
        <h1>Book {room.name}</h1>
        <p className={styles.capacity}>
          {ROOM_TYPE_LABELS[room.type]} with {room.capacity} seats
        </p>
      </header>

      <div className={styles.columns}>
        <Card>
          <section className={styles.section} aria-labelledby="booking-heading">
            <h2 id="booking-heading" className={styles.heading}>
              Your booking
            </h2>
            {renderBooking(room, user)}
          </section>
        </Card>

        <Card>
          <section className={styles.section} aria-labelledby="classes-heading">
            <h2 id="classes-heading" className={styles.heading}>
              {day ? `Classes on ${describeDay(day)}` : "Classes"}
            </h2>
            {renderClasses(room)}
          </section>
        </Card>
      </div>
    </div>
  );
}
