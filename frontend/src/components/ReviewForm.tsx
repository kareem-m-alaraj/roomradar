import { useId, useState } from "react";
import type { FormEvent } from "react";
import type { FetchResult, NewReview, Review } from "../types";
import Button from "./Button";
import ErrorMessage from "./ErrorMessage";
import styles from "./ReviewForm.module.css";

type ReviewFormProps = {
  review?: Review; // the review to edit; left out for a new one
  onSave: (review: NewReview) => Promise<FetchResult<Review>>;
  onCancel?: () => void;
};

const RATINGS: { value: Review["rating"]; label: string }[] = [
  { value: 1, label: "1 star, bad" },
  { value: 2, label: "2 stars, not great" },
  { value: 3, label: "3 stars, okay" },
  { value: 4, label: "4 stars, good" },
  { value: 5, label: "5 stars, very good" },
];

// Used for writing a new review and for editing an old one (BR-V01)
export default function ReviewForm({ review, onSave, onCancel }: ReviewFormProps) {
  const [rating, setRating] = useState<Review["rating"] | null>(review?.rating ?? null);
  const [comment, setComment] = useState(review?.comment ?? "");
  const [ratingError, setRatingError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const formId = useId();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);
    if (rating === null) {
      setRatingError("Please choose 1 to 5 stars.");
      return;
    }

    setIsSaving(true);
    const result = await onSave({ rating, comment: comment.trim() });
    setIsSaving(false);
    // After a success the parent closes the form. After an error the text stays, to try again.
    if (result.status === "error") setSubmitError(result.message);
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <fieldset className={styles.rating} aria-describedby={`${formId}-error`}>
        <legend>Your rating</legend>
        <div className={styles.stars}>
          {RATINGS.map(({ value, label }) => (
            <label key={value} title={label}>
              <input
                type="radio"
                name={`${formId}-rating`}
                className="visually-hidden"
                checked={rating === value}
                onChange={() => {
                  setRating(value);
                  setRatingError(null);
                }}
              />
              <span className={styles.star} aria-hidden="true">
                {rating !== null && value <= rating ? "★" : "☆"}
              </span>
              <span className="visually-hidden">{label}</span>
            </label>
          ))}
        </div>
        <p id={`${formId}-error`} className={styles.fieldError} aria-live="polite">
          {ratingError}
        </p>
      </fieldset>

      <div className={styles.field}>
        <label htmlFor={`${formId}-comment`}>Comment (optional)</label>
        <textarea
          id={`${formId}-comment`}
          className={styles.comment}
          rows={3}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
        />
      </div>

      {submitError && <ErrorMessage message={submitError} />}

      <div className={styles.buttons}>
        <Button type="submit" isLoading={isSaving}>
          {review ? "Save changes" : "Post review"}
        </Button>
        {onCancel && (
          <Button variant="ghost" onClick={onCancel} disabled={isSaving}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
