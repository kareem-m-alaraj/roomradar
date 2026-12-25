import { Router } from "express";
import { getSettings, updateSettings } from "../database";
import { authenticateUser, getSignedInUser, requireRole } from "../middleware";
import { applyPeriodChange } from "../services/scheduleChanges";
import { parseSettingsChanges } from "../validation";

const router = Router();

router.get("/", async (_req, res, next) => {
  try {
    res.json(await getSettings());
  } catch (error) {
    next(error);
  }
});

// BR-S05: admins switch between the normal, midterm and final schedule
router.patch("/", authenticateUser, requireRole("admin"), async (req, res, next) => {
  try {
    const changes = parseSettingsChanges(req.body);
    if (changes.status === "error") {
      res.status(400).json({ error: changes.message });
      return;
    }
    const { currentPeriod: previousPeriod } = await getSettings();
    const settings = await updateSettings(changes.data);
    const cancelledBookings =
      settings.currentPeriod === previousPeriod
        ? 0
        : await applyPeriodChange(settings.currentPeriod, getSignedInUser(req).id);
    res.json({ settings, cancelledBookings });
  } catch (error) {
    next(error);
  }
});

export default router;
