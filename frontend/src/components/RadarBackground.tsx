import styles from "./RadarBackground.module.css";

// Only decoration behind every page, so screen readers skip it
export default function RadarBackground() {
  return (
    <div className={styles.radar} aria-hidden="true">
      <div className={styles.scope}>
        <div className={styles.sweep} />
      </div>
    </div>
  );
}
