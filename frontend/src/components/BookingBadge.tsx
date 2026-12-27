import type { BookingStatus } from "../types";
import styles from "./BookingBadge.module.css";
import Icon from "./Icon";
import type { IconName } from "./Icon";

type BookingBadgeProps = {
  status: BookingStatus;
};

// Every status has its own icon and text, so it is never shown by colour alone
const STATUS_DETAILS: Record<BookingStatus, { label: string; icon: IconName }> = {
  "active": { label: "Booked", icon: "bookmark" },
  "checked-in": { label: "Checked in", icon: "check" },
  "completed": { label: "Completed", icon: "check" },
  "cancelled": { label: "Cancelled", icon: "blocked" },
  "no-show": { label: "No check-in", icon: "hourglass" },
};

export default function BookingBadge({ status }: BookingBadgeProps) {
  const { label, icon } = STATUS_DETAILS[status];
  return (
    <span className={`${styles.badge} ${styles[status]}`}>
      <Icon name={icon} size={16} />
      {label}
    </span>
  );
}
