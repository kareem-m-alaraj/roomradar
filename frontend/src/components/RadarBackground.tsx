import type { CSSProperties } from "react";
import styles from "./RadarBackground.module.css";

// Dots on the radar: degrees clockwise from straight down, and how far from the middle (0 to 1)
const DOTS = [
  { angle: 8, distance: 0.52 },
  { angle: 14, distance: 0.86 },
  { angle: 22, distance: 0.34 },
  { angle: 29, distance: 0.68 },
  { angle: 37, distance: 0.93 },
  { angle: 43, distance: 0.47 },
  { angle: 51, distance: 0.77 },
  { angle: 58, distance: 0.3 },
  { angle: 64, distance: 0.6 },
  { angle: 71, distance: 0.88 },
  { angle: 78, distance: 0.42 },
];
const SWEEP_SECONDS = 9;
const SWEEP_DEGREES = 180; // half of the circle, because the other half is outside the page

function getDotStyle({ angle, distance }: (typeof DOTS)[number]): CSSProperties {
  const radians = (angle * Math.PI) / 180;
  return {
    left: `${50 - 50 * distance * Math.sin(radians)}%`,
    top: `${50 + 50 * distance * Math.cos(radians)}%`,
    // A negative delay starts the animation in the middle, so a dot lights up when the beam passes
    animationDelay: `${(angle / SWEEP_DEGREES - 1) * SWEEP_SECONDS}s`,
  };
}

// Only decoration behind every page, so screen readers skip it
export default function RadarBackground() {
  const scopeStyle = { "--sweep-time": `${SWEEP_SECONDS}s` } as CSSProperties;
  return (
    <div className={styles.radar} aria-hidden="true">
      <div className={styles.scope} style={scopeStyle}>
        <div className={styles.sweep} />
        {DOTS.map((dot) => (
          <span key={dot.angle} className={styles.dot} style={getDotStyle(dot)} />
        ))}
      </div>
    </div>
  );
}
