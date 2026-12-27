import { useEffect } from "react";
import { getBuildings, getRooms, getRoomStatuses } from "../api";
import type { RoomStatusUpdate } from "../api";
import { describeCampusTime, toUtc } from "../campusTime";
import Button from "../components/Button";
import CampusMap from "../components/CampusMap";
import EmptyState from "../components/EmptyState";
import ErrorMessage from "../components/ErrorMessage";
import FilterPanel from "../components/FilterPanel";
import RoomDoor from "../components/RoomDoor";
import Skeleton from "../components/Skeleton";
import TimePicker from "../components/TimePicker";
import {
  CLOSING_HOUR,
  HIDDEN_BUILDING_CODES,
  OPENING_HOUR,
  STATUS_POLL_SECONDS,
} from "../config";
import { useChosenTime } from "../hooks/useChosenTime";
import { useFetch } from "../hooks/useFetch";
import { useLocalStorage } from "../hooks/useLocalStorage";
import { filterRooms, isAvailable, NO_FILTERS, sortRooms } from "../roomFilters";
import type { Building, FetchResult, RoomWithStatus } from "../types";
import styles from "./HomePage.module.css";

const FILTERS_KEY = "campus-space-filters";
const SKELETON_IDS = [1, 2, 3, 4, 5, 6];

type Campus = { buildings: Building[]; rooms: RoomWithStatus[] };

// The buildings and rooms of the home page, without the hidden buildings
async function loadCampus(at?: string): Promise<FetchResult<Campus>> {
  const [buildingsResult, roomsResult] = await Promise.all([getBuildings(), getRooms({ at })]);
  if (buildingsResult.status === "error") return buildingsResult;
  if (roomsResult.status === "error") return roomsResult;

  const buildings = buildingsResult.data.filter(
    (building) => !HIDDEN_BUILDING_CODES.includes(building.code),
  );
  const buildingIds = new Set(buildings.map((building) => building.id));
  const rooms = roomsResult.data.filter((room) => buildingIds.has(room.buildingId));
  return { status: "success", data: { buildings, rooms } };
}

// Puts the newest statuses into the rooms that were loaded once at the start
function applyStatuses(rooms: RoomWithStatus[], updates: RoomStatusUpdate[]): RoomWithStatus[] {
  const updatesByRoom = new Map(updates.map((update) => [update.roomId, update]));
  return rooms.map((room) => {
    const update = updatesByRoom.get(room.id);
    return update ? { ...room, occupancy: update.occupancy, status: update.status } : room;
  });
}

// The campus map with every room, and below it a list of the rooms that have a free seat
export default function HomePage() {
  const { chosenTime, setChosenTime, search } = useChosenTime();
  const at = chosenTime ? toUtc(chosenTime) : undefined;
  const roomsRequest = useFetch(() => loadCampus(at), [at]);
  const statusRequest = useFetch(() => getRoomStatuses(at), [at]);
  const { reload: reloadStatuses } = statusRequest;
  const [savedFilters, setFilters] = useLocalStorage(FILTERS_KEY, NO_FILTERS); // kept for the next visit
  const filters = { ...NO_FILTERS, ...savedFilters }; // an older visit may not have saved every filter

  // BR-N01: the statuses stay up to date without refreshing the page
  useEffect(() => {
    const timerId = setInterval(reloadStatuses, STATUS_POLL_SECONDS * 1000);
    return () => clearInterval(timerId);
  }, [reloadStatuses]);

  const rooms = applyStatuses(roomsRequest.data?.rooms ?? [], statusRequest.data ?? []);
  const matchingRooms = sortRooms(filterRooms(rooms, filters), filters.sortBy);
  const availableRooms = matchingRooms.filter(isAvailable);
  const availableCount = rooms.filter(isAvailable).length;
  const isCampusClosed = rooms.length > 0 && rooms.every((room) => room.status === "closed");

  function getSummary(): string {
    if (!roomsRequest.data) return "See which rooms are free before you walk there.";
    if (chosenTime) {
      return `${availableCount} of ${rooms.length} rooms are available on ${describeCampusTime(chosenTime)}.`;
    }
    if (isCampusClosed) {
      return `The campus is closed now. Rooms are open from ${OPENING_HOUR}:00 to ${CLOSING_HOUR}:00, so choose a time to see which ones are free.`;
    }
    return `${availableCount} of ${rooms.length} rooms are available right now.`;
  }

  function renderRooms() {
    if (roomsRequest.data) {
      if (rooms.length === 0) {
        return <EmptyState title="No rooms yet" message="Rooms appear here once an admin adds them." />;
      }
      if (availableRooms.length === 0) {
        return isCampusClosed ? (
          <EmptyState title="The campus is closed" message="Choose a time above to see the free rooms." />
        ) : (
          <EmptyState title="No available rooms" message="Try another time, or fewer filters.">
            <Button onClick={() => setFilters({ ...NO_FILTERS, sortBy: filters.sortBy })}>
              Clear filters
            </Button>
          </EmptyState>
        );
      }
      return (
        <section className={styles.available} aria-labelledby="available-heading">
          <h2 id="available-heading">Available rooms</h2>
          <ul className={styles.rooms}>
            {availableRooms.map((room) => (
              <li key={room.id}>
                <RoomDoor room={room} search={search} />
              </li>
            ))}
          </ul>
        </section>
      );
    }
    if (roomsRequest.error && !roomsRequest.loading) {
      return <ErrorMessage message={roomsRequest.error} onRetry={roomsRequest.reload} />;
    }
    return (
      <div className={styles.rooms} role="status">
        <span className="visually-hidden">Loading rooms</span>
        {SKELETON_IDS.map((id) => (
          <Skeleton key={id} width="4.75rem" height="7rem" />
        ))}
      </div>
    );
  }

  return (
    <>
      <header className={styles.hero}>
        <h1>Find a free room to study</h1>
        <p className={styles.summary} aria-live="polite">
          {getSummary()}
        </p>
        <TimePicker value={chosenTime} onChange={setChosenTime} />
      </header>
      {roomsRequest.data && statusRequest.error && (
        <div className={styles.notice}>
          <ErrorMessage
            message="Live updates are paused, so these statuses may be out of date."
            onRetry={reloadStatuses}
          />
        </div>
      )}
      {roomsRequest.data && (
        <>
          <FilterPanel
            rooms={rooms}
            buildings={roomsRequest.data.buildings}
            availableCount={availableRooms.length}
            value={filters}
            onChange={setFilters}
          />
          <CampusMap rooms={rooms} matchingRooms={matchingRooms} search={search} />
        </>
      )}
      {renderRooms()}
    </>
  );
}
