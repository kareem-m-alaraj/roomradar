import type { CSSProperties } from "react";
import { Link } from "react-router";
import type { RoomWithStatus } from "../types";
import styles from "./RoomDoor.module.css";

type RoomDoorProps = {
  room: RoomWithStatus; // a room with free seats: "free" or "filling"
  search?: string; // added to the link, so the room page shows the same chosen time
};

// An available room as an open door. The door is half open when the room is filling up.
export default function RoomDoor({ room, search = "" }: RoomDoorProps) {
  const isFilling = room.status === "filling";
  const doorStyle = {
    "--door-angle": isFilling ? "-34deg" : "-64deg",
    "--door-color": `var(--status-${room.status})`,
  } as CSSProperties;

  return (
    <article className={styles.room} style={doorStyle}>
      <h3 className={styles.name}>
        <Link to={`/rooms/${room.id}${search}`} className={styles.link}>
          <span className="visually-hidden">Room </span>
          {room.code}
        </Link>
      </h3>
      <div className={styles.wall} aria-hidden="true">
        <div className={styles.frame}>
          <div className={styles.door} />
        </div>
      </div>
      <p className={styles.status}>{isFilling ? "Filling up" : "Free"}</p>
      <p className={styles.details}>{room.capacity - room.occupancy} seats free</p>
      {room.description && <p className={styles.details}>{room.description}</p>}
    </article>
  );
}
