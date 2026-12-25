import { Router } from "express";
import {
  createScheduleEntry,
  deleteScheduleEntry,
  getRoomById,
  getSchedule,
  getScheduleEntryById,
  getSettings,
  updateScheduleEntry,
} from "../database";
import { authenticateUser, getSignedInUser, requireRole, validateId } from "../middleware";
import { applyScheduleChange } from "../services/scheduleChanges";
import {
  findScheduleClash,
  findTimingProblem,
  getEntryDay,
  hasMoved,
} from "../services/scheduleRules";
import type { NewScheduleEntry } from "../types";
import {
  parseNewScheduleEntry,
  parseScheduleChanges,
  parseScheduleFilters,
} from "../validation";

type EntryProblem = { status: 400 | 409; message: string };

const router = Router();

// Shared by create and update. `ownId` is left out, so an entry never clashes with itself.
async function findEntryProblem(
  entry: NewScheduleEntry,
  ownId?: number,
): Promise<EntryProblem | null> {
  const timingProblem = findTimingProblem(entry);
  if (timingProblem) return { status: 400, message: timingProblem };
  if (!(await getRoomById(entry.roomId))) {
    return { status: 400, message: "This room doesn't exist." };
  }
  const roomEntries = await getSchedule({ roomId: entry.roomId, period: entry.period });
  const clash = findScheduleClash(entry, roomEntries.filter((other) => other.id !== ownId));
  if (!clash) return null;
  return {
    status: 409,
    message: `The room is already used for ${clash.courseCode} (${clash.kind}) from ${clash.startTime} to ${clash.endTime}.`,
  };
}

router.get("/", async (req, res, next) => {
  try {
    const query = parseScheduleFilters(req.query);
    if (query.status === "error") {
      res.status(400).json({ error: query.message });
      return;
    }
    const { dayOfWeek, ...filters } = query.data;
    const { currentPeriod } = await getSettings();
    const schedule = await getSchedule({ ...filters, period: filters.period ?? currentPeriod });
    // Filtered here and not in the database, because exams have a date instead of a weekday
    res.json(
      schedule.filter((entry) => dayOfWeek === undefined || getEntryDay(entry) === dayOfWeek),
    );
  } catch (error) {
    next(error);
  }
});

router.post("/", authenticateUser, requireRole("admin"), async (req, res, next) => {
  try {
    const newEntry = parseNewScheduleEntry(req.body);
    if (newEntry.status === "error") {
      res.status(400).json({ error: newEntry.message });
      return;
    }
    const problem = await findEntryProblem(newEntry.data);
    if (problem) {
      res.status(problem.status).json({ error: problem.message });
      return;
    }
    const entry = await createScheduleEntry(newEntry.data);
    const cancelledBookings = await applyScheduleChange(entry, "added", getSignedInUser(req).id);
    res.status(201).json({ entry, cancelledBookings });
  } catch (error) {
    next(error);
  }
});

router.put("/:id", authenticateUser, requireRole("admin"), validateId, async (req, res, next) => {
  try {
    const changes = parseScheduleChanges(req.body);
    if (changes.status === "error") {
      res.status(400).json({ error: changes.message });
      return;
    }
    const entry = await getScheduleEntryById(Number(req.params.id));
    if (!entry) {
      res.status(404).json({ error: "Schedule entry not found." });
      return;
    }
    const problem = await findEntryProblem({ ...entry, ...changes.data }, entry.id);
    if (problem) {
      res.status(problem.status).json({ error: problem.message });
      return;
    }
    const updatedEntry = await updateScheduleEntry(entry.id, changes.data);
    if (!updatedEntry) {
      res.status(404).json({ error: "Schedule entry not found." });
      return;
    }
    const cancelledBookings = await applyScheduleChange(
      updatedEntry,
      hasMoved(entry, updatedEntry) ? "moved to" : "updated",
      getSignedInUser(req).id,
    );
    res.json({ entry: updatedEntry, cancelledBookings });
  } catch (error) {
    next(error);
  }
});

router.delete("/:id", authenticateUser, requireRole("admin"), validateId, async (req, res, next) => {
  try {
    const wasDeleted = await deleteScheduleEntry(Number(req.params.id));
    if (!wasDeleted) {
      res.status(404).json({ error: "Schedule entry not found." });
      return;
    }
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

export default router;
