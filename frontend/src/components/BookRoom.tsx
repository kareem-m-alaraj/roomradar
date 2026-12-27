import { BOOKING_POLICY } from "../config";
import { useAuth } from "../hooks/useAuth";
import type { Role, Room } from "../types";
import styles from "./BookRoom.module.css";
import ButtonLink from "./ButtonLink";

type BookRoomProps = {
  room: Room;
};

const ROLE_NAMES: Record<Role, string> = { student: "students", club: "clubs", admin: "admins" };

// ["students", "clubs", "admins"] becomes "Students, clubs and admins"
function listRoles(roles: Role[]): string {
  const text = new Intl.ListFormat("en-GB").format(roles.map((role) => ROLE_NAMES[role]));
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// The button only appears for people who can use it. The server checks every booking again.
export default function BookRoom({ room }: BookRoomProps) {
  const { user } = useAuth();
  const policy = BOOKING_POLICY[room.type]; // BR-B17

  // BR-R06
  if (room.isOutOfService) {
    return <p className={styles.rule}>This room is out of service, so it can't be booked.</p>;
  }

  // Someone who isn't signed in sees the button too: the booking page asks them to sign in first
  const canBook = !user || policy.seat.includes(user.role) || policy.room.includes(user.role);
  return (
    <div className={styles.bookRoom}>
      {canBook ? (
        <ButtonLink to={`/book/${room.id}`}>Book this room</ButtonLink>
      ) : (
        <p className={styles.refused}>Your account can't book this room.</p>
      )}
      <p className={styles.rule}>
        {policy.seat.length > 0 && `${listRoles(policy.seat)} can book a seat. `}
        {listRoles(policy.room)} can book the whole room.
      </p>
    </div>
  );
}
