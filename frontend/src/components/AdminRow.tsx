import type { ReactNode } from "react";
import styles from "./AdminRow.module.css";

type AdminRowProps = {
  title: string;
  details: string[]; // one line each
  label?: string; // a short remark next to the title
  children: ReactNode; // the buttons
};

// One item in a list on the admin page. On a phone the buttons are below the text.
export default function AdminRow({ title, details, label, children }: AdminRowProps) {
  return (
    <li className={styles.row}>
      <div className={styles.text}>
        <h3 className={styles.title}>
          {title}
          {label && <span className={styles.label}>{label}</span>}
        </h3>
        {details.map((line) => (
          <p key={line} className={styles.details}>
            {line}
          </p>
        ))}
      </div>
      <div className={styles.buttons}>{children}</div>
    </li>
  );
}
