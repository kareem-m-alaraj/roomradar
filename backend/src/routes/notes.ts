import { Router } from "express";
import { createNote, deleteNote, getNotesByRoom, getRoomById } from "../database";
import { authenticateUser, getSignedInUser, requireRole, validateId } from "../middleware";
import { parseNote } from "../validation";

const router = Router();

router.get("/rooms/:id/notes", validateId, async (req, res, next) => {
  try {
    const room = await getRoomById(Number(req.params.id));
    if (!room) {
      res.status(404).json({ error: "Room not found." });
      return;
    }
    res.json(await getNotesByRoom(room.id));
  } catch (error) {
    next(error);
  }
});

router.post(
  "/rooms/:id/notes",
  authenticateUser,
  requireRole("admin"),
  validateId,
  async (req, res, next) => {
    try {
      const note = parseNote(req.body);
      if (note.status === "error") {
        res.status(400).json({ error: note.message });
        return;
      }
      const room = await getRoomById(Number(req.params.id));
      if (!room) {
        res.status(404).json({ error: "Room not found." });
        return;
      }
      res.status(201).json(await createNote(room.id, getSignedInUser(req).id, note.data.text));
    } catch (error) {
      next(error);
    }
  },
);

router.delete(
  "/notes/:id",
  authenticateUser,
  requireRole("admin"),
  validateId,
  async (req, res, next) => {
    try {
      const wasDeleted = await deleteNote(Number(req.params.id));
      if (!wasDeleted) {
        res.status(404).json({ error: "Note not found." });
        return;
      }
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  },
);

export default router;
