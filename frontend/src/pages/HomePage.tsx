import { useEffect } from "react";
import { getRooms, getRoomStatuses } from "../api";
import type { RoomStatusUpdate } from "../api";
import Card from "../components/Card";
import EmptyState from "../components/EmptyState";
import ErrorMessage from "../components/ErrorMessage";
import RoomCard from "../components/RoomCard";
import Skeleton from "../components/Skeleton";
import { STATUS_POLL_SECONDS } from "../config";
import { useFetch } from "../hooks/useFetch";
import type { RoomWithStatus } from "../types";
import styles from "./HomePage.module.css";

const SKELETON_IDS = [1, 2, 3, 4, 5, 6];

// Puts the newest statuses into the rooms that were loaded once at the start
function applyStatuses(rooms: RoomWithStatus[], updates: RoomStatusUpdate[]): RoomWithStatus[] {
  const updatesByRoom = new Map(updates.map((update) => [update.roomId, update]));
  return rooms.map((room) => {
    const update = updatesByRoom.get(room.id);
    return update ? { ...room, occupancy: update.occupancy, status: update.status } : room;
  });
}

// Temporary home page: a simple list until the campus map is ready
export default function HomePage() {
  const roomsRequest = useFetch(() => getRooms(), []);
  const statusRequest = useFetch(() => getRoomStatuses(), []);
  const { reload: reloadStatuses } = statusRequest;

  // BR-N01: the statuses stay up to date without refreshing the page
  useEffect(() => {
    const timerId = setInterval(reloadStatuses, STATUS_POLL_SECONDS * 1000);
    return () => clearInterval(timerId);
  }, [reloadStatuses]);

  const rooms = applyStatuses(roomsRequest.data ?? [], statusRequest.data ?? []);
  const availableCount = rooms.filter(
    (room) => room.status === "free" || room.status === "filling",
  ).length;

  function renderRooms() {
    if (roomsRequest.data) {
      if (rooms.length === 0) {
        return <EmptyState title="No rooms yet" message="Rooms appear here once an admin adds them." />;
      }
      return (
        <ul className={styles.rooms}>
          {rooms.map((room) => (
            <li key={room.id}>
              <RoomCard room={room} />
            </li>
          ))}
        </ul>
      );
    }
    if (roomsRequest.error && !roomsRequest.loading) {
      return <ErrorMessage message={roomsRequest.error} onRetry={roomsRequest.reload} />;
    }
    return (
      <div className={styles.rooms} role="status">
        <span className="visually-hidden">Loading rooms</span>
        {SKELETON_IDS.map((id) => (
          <Card key={id} className={styles.skeletonCard}>
            <Skeleton width="55%" height="1.5rem" />
            <Skeleton width="70%" />
            <Skeleton height="0.5rem" />
          </Card>
        ))}
      </div>
    );
  }

  return (
    <>
      <header className={styles.hero}>
        <h1>Find a free room to study</h1>
        <p className={styles.summary}>
          {roomsRequest.data
            ? `${availableCount} of ${rooms.length} rooms are available right now.`
            : "See which rooms are free before you walk there."}
        </p>
      </header>
      {roomsRequest.data && statusRequest.error && (
        <div className={styles.notice}>
          <ErrorMessage
            message="Live updates are paused, so these statuses may be out of date."
            onRetry={reloadStatuses}
          />
        </div>
      )}
      {renderRooms()}
    </>
  );
}
