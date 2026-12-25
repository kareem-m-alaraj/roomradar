import { Router } from "express";
import {
  createRoom,
  deleteRoom,
  getBuildingById,
  getRoomById,
  getRooms,
  getSchedule,
  getSettings,
  updateRoom,
} from "../database";
import { authenticateUser, requireRole, validateId } from "../middleware";
import { getScheduleForDay } from "../services/availability";
import { addStatusToRooms } from "../services/roomStatus";
import type { NewRoom } from "../types";
import {
  parseAt,
  parseNewRoom,
  parseOnlyAvailable,
  parseRoomChanges,
  parseRoomFilters,
} from "../validation";

const router = Router();

// Returns what is wrong with the room's place on campus, or null when it is fine
async function findLocationProblem(
  room: Pick<NewRoom, "buildingId" | "floor">,
): Promise<string | null> {
  const building = await getBuildingById(room.buildingId);
  if (!building) return "This building doesn't exist.";
  if (room.floor > building.floors) {
    return `${building.name} only has ${building.floors} floors.`;
  }
  return null;
}

router.get("/", async (req, res, next) => {
  try {
    const filters = parseRoomFilters(req.query);
    if (filters.status === "error") {
      res.status(400).json({ error: filters.message });
      return;
    }
    const at = parseAt(req.query);
    if (at.status === "error") {
      res.status(400).json({ error: at.message });
      return;
    }
    const onlyAvailable = parseOnlyAvailable(req.query);
    if (onlyAvailable.status === "error") {
      res.status(400).json({ error: onlyAvailable.message });
      return;
    }

    const rooms = await addStatusToRooms(await getRooms(filters.data), at.data);
    const availableRooms = rooms.filter(
      (room) => room.status === "free" || room.status === "filling",
    );
    res.json(onlyAvailable.data ? availableRooms : rooms);
  } catch (error) {
    next(error);
  }
});

// Must come before "/:id", or Express would read "status" as an id
router.get("/status", async (req, res, next) => {
  try {
    const at = parseAt(req.query);
    if (at.status === "error") {
      res.status(400).json({ error: at.message });
      return;
    }
    const rooms = await addStatusToRooms(await getRooms(), at.data);
    res.json(rooms.map(({ id, occupancy, status }) => ({ roomId: id, occupancy, status })));
  } catch (error) {
    next(error);
  }
});

router.get("/:id", validateId, async (req, res, next) => {
  try {
    const at = parseAt(req.query);
    if (at.status === "error") {
      res.status(400).json({ error: at.message });
      return;
    }
    const room = await getRoomById(Number(req.params.id));
    if (!room) {
      res.status(404).json({ error: "Room not found." });
      return;
    }
    const [roomWithStatus] = await addStatusToRooms([room], at.data);
    const { currentPeriod } = await getSettings();
    const schedule = await getSchedule({ roomId: room.id, period: currentPeriod });
    res.json({ ...roomWithStatus, todaySchedule: getScheduleForDay(schedule, at.data) });
  } catch (error) {
    next(error);
  }
});

router.post("/", authenticateUser, requireRole("admin"), async (req, res, next) => {
  try {
    const newRoom = parseNewRoom(req.body);
    if (newRoom.status === "error") {
      res.status(400).json({ error: newRoom.message });
      return;
    }
    const locationProblem = await findLocationProblem(newRoom.data);
    if (locationProblem) {
      res.status(400).json({ error: locationProblem });
      return;
    }
    res.status(201).json(await createRoom(newRoom.data));
  } catch (error) {
    next(error);
  }
});

router.put("/:id", authenticateUser, requireRole("admin"), validateId, async (req, res, next) => {
  try {
    const changes = parseRoomChanges(req.body);
    if (changes.status === "error") {
      res.status(400).json({ error: changes.message });
      return;
    }
    const room = await getRoomById(Number(req.params.id));
    if (!room) {
      res.status(404).json({ error: "Room not found." });
      return;
    }
    const locationProblem = await findLocationProblem({ ...room, ...changes.data });
    if (locationProblem) {
      res.status(400).json({ error: locationProblem });
      return;
    }
    res.json(await updateRoom(room.id, changes.data));
  } catch (error) {
    next(error);
  }
});

router.delete("/:id", authenticateUser, requireRole("admin"), validateId, async (req, res, next) => {
  try {
    const wasDeleted = await deleteRoom(Number(req.params.id));
    if (!wasDeleted) {
      res.status(404).json({ error: "Room not found." });
      return;
    }
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

export default router;
