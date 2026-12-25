import type { RoomStatus } from "../types";
import styles from "./Badge.module.css";
import Icon from "./Icon";
import type { IconName } from "./Icon";

type BadgeProps = {
  status: RoomStatus;
};

// Every status has its own icon and text, so it is never shown by colour alone
const STATUS_DETAILS: Record<RoomStatus, { label: string; icon: IconName }> = {
  "free": { label: "Free", icon: "check" },
  "filling": { label: "Filling up", icon: "hourglass" },
  "full": { label: "Full", icon: "blocked" },
  "reserved": { label: "Reserved", icon: "bookmark" },
  "in-class": { label: "In class", icon: "book" },
  "closed": { label: "Closed", icon: "lock" },
};

export default function Badge({ status }: BadgeProps) {
  const { label, icon } = STATUS_DETAILS[status];
  return (
    // The key replaces the badge when the status changes, which plays its entry animation
    <span key={status} className={`${styles.badge} ${styles[status]}`}>
      <Icon name={icon} size={16} />
      {label}
    </span>
  );
}
