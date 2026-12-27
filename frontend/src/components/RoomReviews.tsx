import { useState } from "react";
import { useLocation } from "react-router";
import { createReview, deleteReview, getMyBookings, getReviews, updateReview } from "../api";
import type { BookingWithRoom } from "../api";
import { describeDate } from "../campusTime";
import { MAX_RATING } from "../config";
import { useAuth } from "../hooks/useAuth";
import { useFetch } from "../hooks/useFetch";
import { useToast } from "../hooks/useToast";
import type { FetchResult, NewReview, Review } from "../types";
import Button from "./Button";
import ButtonLink from "./ButtonLink";
import ErrorMessage from "./ErrorMessage";
import ReviewForm from "./ReviewForm";
import styles from "./RoomReviews.module.css";
import Skeleton from "./Skeleton";
import Stars from "./Stars";

type RoomReviewsProps = {
  roomId: number;
};

const NO_BOOKINGS: FetchResult<BookingWithRoom[]> = { status: "success", data: [] };

function getAverage(reviews: Review[]): string {
  const total = reviews.reduce((sum, review) => sum + review.rating, 0);
  return (total / reviews.length).toFixed(1);
}

export default function RoomReviews({ roomId }: RoomReviewsProps) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { pathname, search } = useLocation();
  const userId = user?.id;
  const reviewsRequest = useFetch(() => getReviews(roomId), [roomId]);
  const bookingsRequest = useFetch(
    async () => (userId === undefined ? NO_BOOKINGS : getMyBookings()),
    [userId],
  );
  const [editedId, setEditedId] = useState<number | null>(null);
  const [deletedId, setDeletedId] = useState<number | null>(null); // while the server deletes it

  const { data: reviews, reload } = reviewsRequest;

  async function handleCreate({ rating, comment }: NewReview) {
    // An empty comment is left out, so it isn't stored as an empty text
    const result = await createReview(roomId, { rating, comment: comment || undefined });
    if (result.status === "success") {
      showToast("success", "Your review has been posted.");
      reload();
    }
    return result;
  }

  async function handleUpdate(id: number, changes: NewReview) {
    const result = await updateReview(id, changes);
    if (result.status === "success") {
      showToast("success", "Your review has been changed.");
      setEditedId(null);
      reload();
    }
    return result;
  }

  async function handleDelete(review: Review) {
    const question =
      review.userId === userId ? "Delete your review?" : `Delete the review by ${review.userName}?`;
    if (!confirm(`${question} This can't be undone.`)) return;
    setDeletedId(review.id);
    const result = await deleteReview(review.id);
    setDeletedId(null);
    if (result.status === "success") {
      showToast("success", "The review has been deleted.");
      reload();
    } else {
      showToast("error", result.message);
    }
  }

  // BR-V02: students and clubs, after a finished booking here, one review each.
  // This only decides what the page shows; the server checks the same rule again.
  function renderNewReview(currentReviews: Review[]) {
    if (!user) {
      return (
        <div className={styles.signIn}>
          <p className={styles.muted}>Have you used this room? Sign in to review it.</p>
          {/* The login page sends the user back to `from` */}
          <ButtonLink variant="secondary" to="/login" state={{ from: pathname + search }}>
            Sign in
          </ButtonLink>
        </div>
      );
    }
    if (user.role === "admin") return null;
    if (currentReviews.some((review) => review.userId === user.id)) return null;
    if (!bookingsRequest.data) return null;
    const hasFinishedBooking = bookingsRequest.data.some(
      (booking) => booking.roomId === roomId && booking.status === "completed",
    );
    if (!hasFinishedBooking) {
      return (
        <p className={styles.muted}>You can review this room after a booking here has ended.</p>
      );
    }
    return <ReviewForm onSave={handleCreate} />;
  }

  function renderReview(review: Review) {
    const isOwn = review.userId === userId;
    if (editedId === review.id) {
      return (
        <ReviewForm
          review={review}
          onSave={(changes) => handleUpdate(review.id, changes)}
          onCancel={() => setEditedId(null)}
        />
      );
    }
    return (
      <>
        <div className={styles.reviewHeader}>
          <h3 className={styles.author}>{isOwn ? "You" : review.userName}</h3>
          <Stars rating={review.rating} />
        </div>
        {review.comment && <p className={styles.comment}>{review.comment}</p>}
        <time className={styles.muted} dateTime={review.createdAt}>
          {describeDate(review.createdAt)}
        </time>
        {(isOwn || user?.role === "admin") && (
          <div className={styles.actions}>
            {isOwn && (
              <Button variant="secondary" onClick={() => setEditedId(review.id)}>
                Edit
              </Button>
            )}
            <Button
              variant="ghost"
              isLoading={deletedId === review.id}
              onClick={() => handleDelete(review)}
            >
              Delete
            </Button>
          </div>
        )}
      </>
    );
  }

  if (!reviews) {
    if (reviewsRequest.error && !reviewsRequest.loading) {
      return <ErrorMessage message={reviewsRequest.error} onRetry={reload} />;
    }
    return <Skeleton width="70%" />;
  }

  return (
    <div className={styles.reviews}>
      {reviews.length > 0 ? (
        <p>
          <strong>{getAverage(reviews)}</strong> out of {MAX_RATING}, from {reviews.length}{" "}
          {reviews.length === 1 ? "review" : "reviews"}
        </p>
      ) : (
        <p className={styles.muted}>No reviews yet.</p>
      )}
      {renderNewReview(reviews)}
      {reviews.length > 0 && (
        <ul className={styles.list}>
          {reviews.map((review) => (
            <li key={review.id}>{renderReview(review)}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
