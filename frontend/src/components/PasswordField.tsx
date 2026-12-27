import { useState } from "react";
import FormField from "./FormField";
import Icon from "./Icon";
import styles from "./PasswordField.module.css";

type PasswordFieldProps = {
  id: string;
  label: string;
  autoComplete: "current-password" | "new-password";
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  error?: string;
};

export default function PasswordField({
  id,
  label,
  autoComplete,
  value,
  onChange,
  hint,
  error,
}: PasswordFieldProps) {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <FormField id={id} label={label} hint={hint} error={error}>
      <div className={styles.row}>
        <input
          id={id}
          type={isVisible ? "text" : "password"}
          autoComplete={autoComplete}
          className={styles.input}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error !== undefined}
          aria-describedby={`${id}-error`}
        />
        <button
          type="button"
          className={styles.toggle}
          aria-label={`${isVisible ? "Hide" : "Show"} ${label.toLowerCase()}`}
          onClick={() => setIsVisible((prev) => !prev)}
        >
          <Icon name={isVisible ? "eye-off" : "eye"} />
        </button>
      </div>
    </FormField>
  );
}
