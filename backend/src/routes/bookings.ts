import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import { getNow } from "../clock";
import {
  createBooking,
  getBookingById,
  getBookingsByUser,
  getRoomById,
  getSchedule,
  getSettings,
  updateBookingStatus,
} from "../database";
import { authenticateUser, getSignedInUser, validateId } from "../middleware";
import { findStudentEmails } from "../services/accounts";
import {
  checkBookingConflicts,
  checkBookingRequest,
  checkCancellation,
  checkCheckIn,
} from "../services/bookingRules";
import type { RuleError } from "../services/bookingRules";
import type { Booking, BookingStatus } from "../types";
import { parseNewBooking } from "../validation";

const router = Router();

// Every booking route needs a signed-in user
router.use(authenticateUser);

router.get("/me", async (req, res, next) => {
  try {
    res.json(await getBookingsByUser(getSignedInUser(req).id));
  } catch (error) {
    next(error);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const user = getSignedInUser(req);
    const newBooking = parseNewBooking(req.body);
    if (newBooking.status === "error") {
      res.status(400).json({ error: newBooking.message });
      return;
    }
    const booking = newBooking.data;
    const room = await getRoomById(booking.roomId);
    if (!room) {
      res.status(404).json({ error: "Room not found." });
      return;
    }

    const { currentPeriod } = await getSettings();
    const schedule = await getSchedule({ roomId: room.id, period: currentPeriod });
    const studentEmails = await findStudentEmails(booking.memberEmails ?? []);
    const problem = checkBookingRequest(booking, room, user, studentEmails, schedule, getNow());
    if (problem) {
      res.status(problem.status).json({ error: problem.message });
      return;
    }

    const result = await createBooking(user.id, booking, (currentBookings) =>
      checkBookingConflicts(booking, room, user, currentBookings),
    );
    if (result.status === "refused") {
      res.status(result.error.status).json({ error: result.error.message });
      return;
    }
    res.status(201).json(result.booking);
  } catch (error) {
    next(error);
  }
});

// Cancel and check-in work the same way: find the booking, check the rule, change the status
function changeStatus(
  newStatus: BookingStatus,
  checkRule: (booking: Booking, now: Date) => RuleError | null,
) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const booking = await getBookingById(Number(req.params.id));
      if (!booking) {
        res.status(404).json({ error: "Booking not found." });
        return;
      }
      // BR-U02: students only change their own bookings
      if (booking.userId !== getSignedInUser(req).id) {
        res.status(403).json({ error: "This booking belongs to someone else." });
        return;
      }
      const problem = checkRule(booking, getNow());
      if (problem) {
        res.status(problem.status).json({ error: problem.message });
        return;
      }
      res.json(await updateBookingStatus(booking.id, newStatus));
    } catch (error) {
      next(error);
    }
  };
}

router.patch("/:id/cancel", validateId, changeStatus("cancelled", checkCancellation));
router.patch("/:id/check-in", validateId, changeStatus("checked-in", checkCheckIn));

export default router;
