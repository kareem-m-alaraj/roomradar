import { Router } from "express";
import { getNow } from "../clock";
import {
  createReview,
  deleteReview,
  getBookingsByUser,
  getReviewById,
  getReviewsByRoom,
  getRoomById,
  updateReview,
} from "../database";
import { authenticateUser, getSignedInUser, requireRole, validateId } from "../middleware";
import { hasPastBooking } from "../services/bookingRules";
import { parseNewReview, parseReviewChanges } from "../validation";

const router = Router();

router.get("/rooms/:id/reviews", validateId, async (req, res, next) => {
  try {
    const room = await getRoomById(Number(req.params.id));
    if (!room) {
      res.status(404).json({ error: "Room not found." });
      return;
    }
    res.json(await getReviewsByRoom(room.id));
  } catch (error) {
    next(error);
  }
});

// BR-V02: students and clubs can review, admins can't
router.post(
  "/rooms/:id/reviews",
  authenticateUser,
  requireRole("student", "club"),
  validateId,
  async (req, res, next) => {
    try {
      const user = getSignedInUser(req);
      const newReview = parseNewReview(req.body);
      if (newReview.status === "error") {
        res.status(400).json({ error: newReview.message });
        return;
      }
      const room = await getRoomById(Number(req.params.id));
      if (!room) {
        res.status(404).json({ error: "Room not found." });
        return;
      }

      // BR-V02: only after a past booking, and one review per account per room
      const bookings = await getBookingsByUser(user.id);
      if (!hasPastBooking(bookings, room.id, getNow())) {
        res.status(403).json({ error: "You can only review a room after a booking there has ended." });
        return;
      }
      const reviews = await getReviewsByRoom(room.id);
      if (reviews.some((review) => review.userId === user.id)) {
        res.status(409).json({ error: "You have already reviewed this room. Edit your review instead." });
        return;
      }
      res.status(201).json(await createReview(room.id, user.id, newReview.data));
    } catch (error) {
      next(error);
    }
  },
);

router.put("/reviews/:id", authenticateUser, validateId, async (req, res, next) => {
  try {
    const changes = parseReviewChanges(req.body);
    if (changes.status === "error") {
      res.status(400).json({ error: changes.message });
      return;
    }
    const review = await getReviewById(Number(req.params.id));
    if (!review) {
      res.status(404).json({ error: "Review not found." });
      return;
    }
    if (review.userId !== getSignedInUser(req).id) {
      res.status(403).json({ error: "You can only edit your own review." });
      return;
    }
    res.json(await updateReview(review.id, changes.data));
  } catch (error) {
    next(error);
  }
});

router.delete("/reviews/:id", authenticateUser, validateId, async (req, res, next) => {
  try {
    const user = getSignedInUser(req);
    const review = await getReviewById(Number(req.params.id));
    if (!review) {
      res.status(404).json({ error: "Review not found." });
      return;
    }
    if (review.userId !== user.id && user.role !== "admin") {
      res.status(403).json({ error: "You can only delete your own review." });
      return;
    }
    await deleteReview(review.id);
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

export default router;
