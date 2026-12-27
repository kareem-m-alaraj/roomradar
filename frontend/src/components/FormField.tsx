import type { ReactNode } from "react";
import styles from "./FormField.module.css";

type FormFieldProps = {
  id: string; // the id of the input, which points to `${id}-error` with aria-describedby
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode; // the input or select
};

// A label, a control and its error message: the same for every field on the admin page
export default function FormField({ id, label, hint, error, children }: FormFieldProps) {
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && <p className={styles.hint}>{hint}</p>}
      <p id={`${id}-error`} className={styles.error} aria-live="polite">
        {error}
      </p>
    </div>
  );
}
