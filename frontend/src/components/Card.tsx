import type { ComponentProps } from "react";
import styles from "./Card.module.css";

type CardProps = ComponentProps<"div"> & {
  isInteractive?: boolean; // lifts on hover, for cards that contain a link
};

export default function Card({ isInteractive = false, className = "", ...divProps }: CardProps) {
  return (
    <div
      {...divProps}
      className={`${styles.card} ${isInteractive ? styles.interactive : ""} ${className}`}
    />
  );
}
