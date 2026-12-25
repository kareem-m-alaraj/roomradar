import { Router } from "express";
import { getNow } from "../clock";
import { getBuildingById, getBuildings, getRooms } from "../database";
import { validateId } from "../middleware";
import { addStatusToRooms } from "../services/roomStatus";

const router = Router();

router.get("/", async (_req, res, next) => {
  try {
    res.json(await getBuildings());
  } catch (error) {
    next(error);
  }
});

router.get("/:id", validateId, async (req, res, next) => {
  try {
    const building = await getBuildingById(Number(req.params.id));
    if (!building) {
      res.status(404).json({ error: "Building not found." });
      return;
    }
    const rooms = await getRooms({ buildingId: building.id });
    res.json({ ...building, rooms: await addStatusToRooms(rooms, getNow()) });
  } catch (error) {
    next(error);
  }
});

export default router;
