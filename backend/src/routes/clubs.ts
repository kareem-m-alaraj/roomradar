import { Router } from "express";
import { STUDENT_EMAIL_DOMAIN } from "../config";
import { createClub, deleteClub, getClubByEmail, getClubs } from "../database";
import { authenticateUser, requireRole, validateId } from "../middleware";
import { createClubAccount } from "../services/accounts";
import type { CreatedClub } from "../types";
import { parseNewClub } from "../validation";

const router = Router();

// Only admins manage the club list (BR-U03)
router.use(authenticateUser, requireRole("admin"));

router.get("/", async (_req, res, next) => {
  try {
    res.json(await getClubs());
  } catch (error) {
    next(error);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const newClub = parseNewClub(req.body);
    if (newClub.status === "error") {
      res.status(400).json({ error: newClub.message });
      return;
    }
    if (!newClub.data.email.endsWith(`@${STUDENT_EMAIL_DOMAIN}`)) {
      res.status(400).json({ error: `A club email must end with @${STUDENT_EMAIL_DOMAIN}.` });
      return;
    }
    if (await getClubByEmail(newClub.data.email)) {
      res.status(409).json({ error: "This email is already on the club list." });
      return;
    }
    const club = await createClub(newClub.data);
    const temporaryPassword = await createClubAccount(newClub.data);
    const createdClub: CreatedClub = { club, temporaryPassword };
    res.status(201).json(createdClub);
  } catch (error) {
    next(error);
  }
});

router.delete("/:id", validateId, async (req, res, next) => {
  try {
    const wasDeleted = await deleteClub(Number(req.params.id));
    if (!wasDeleted) {
      res.status(404).json({ error: "Club not found." });
      return;
    }
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

export default router;
