import styles from "./Spinner.module.css";

type SpinnerProps = {
  size?: number;
  label?: string; // leave out when the text next to the spinner already says what is loading
};

export default function Spinner({ size = 28, label }: SpinnerProps) {
  return (
    <span className={styles.wrapper} role={label ? "status" : undefined}>
      <span className={styles.spinner} style={{ width: size, height: size }} aria-hidden="true" />
      {label && <span className="visually-hidden">{label}</span>}
    </span>
  );
}
