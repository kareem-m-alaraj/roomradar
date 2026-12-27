import { MAX_RATING } from "../config";
import styles from "./Stars.module.css";

type StarsProps = {
  rating: number;
};

// The stars are for the eye, the hidden text says the same to a screen reader
export default function Stars({ rating }: StarsProps) {
  const filledCount = Math.round(rating);
  return (
    <span className={styles.stars}>
      <span aria-hidden="true">
        {"★".repeat(filledCount)}
        {"☆".repeat(MAX_RATING - filledCount)}
      </span>
      <span className="visually-hidden">
        {rating} out of {MAX_RATING} stars
      </span>
    </span>
  );
}
