import type { ReactNode } from "react";
import styles from "./EmptyState.module.css";
import Icon from "./Icon";
import type { IconName } from "./Icon";

type EmptyStateProps = {
  title: string;
  message: string;
  icon?: IconName;
  children?: ReactNode; // for example a button with the next step
};

export default function EmptyState({ title, message, icon = "door", children }: EmptyStateProps) {
  return (
    <section className={styles.emptyState}>
      <span className={styles.icon}>
        <Icon name={icon} size={28} />
      </span>
      <h2>{title}</h2>
      <p className={styles.message}>{message}</p>
      {children}
    </section>
  );
}
