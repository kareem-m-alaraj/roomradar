import type { CSSProperties } from "react";
import { Link } from "react-router";
import type { RoomType, RoomWithStatus } from "../types";
import Badge from "./Badge";
import Card from "./Card";
import styles from "./RoomCard.module.css";

type RoomCardProps = {
  room: RoomWithStatus;
};

const ROOM_TYPE_LABELS: Record<RoomType, string> = {
  "classroom": "Classroom",
  "computer-lab": "Computer lab",
  "amphitheatre": "Amphitheatre",
};

export default function RoomCard({ room }: RoomCardProps) {
  const fillStyle: CSSProperties = {
    transform: `scaleX(${Math.min(room.occupancy / room.capacity, 1)})`,
    backgroundColor: `var(--status-${room.status})`,
  };

  return (
    <Card isInteractive className={styles.roomCard}>
      <div className={styles.header}>
        <h2 className={styles.name}>
          <Link to={`/rooms/${room.id}`} className={styles.link}>
            {room.name}
          </Link>
        </h2>
        <Badge status={room.status} />
      </div>
      <p className={styles.details}>
        {ROOM_TYPE_LABELS[room.type]}, floor {room.floor}
      </p>
      <div className={styles.seats}>
        <p>
          <strong>{room.occupancy}</strong> of {room.capacity} seats taken
        </p>
        <div className={styles.track} aria-hidden="true">
          <div className={styles.fill} style={fillStyle} />
        </div>
      </div>
    </Card>
  );
}
