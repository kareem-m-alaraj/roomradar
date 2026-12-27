import { useEffect } from "react";
import type { CSSProperties } from "react";
import { Link, useParams } from "react-router";
import { getBuildings, getRoom } from "../api";
import type { RoomDetails } from "../api";
import { FLOOR_NAMES } from "../campus/campusData";
import { describeCampusTime, describeDay, getCampusNow, toUtc } from "../campusTime";
import Badge from "../components/Badge";
import BookRoom from "../components/BookRoom";
import ButtonLink from "../components/ButtonLink";
import Card from "../components/Card";
import EmptyState from "../components/EmptyState";
import ErrorMessage from "../components/ErrorMessage";
import RoomNotes from "../components/RoomNotes";
import RoomReviews from "../components/RoomReviews";
import RoomSchedule from "../components/RoomSchedule";
import Skeleton from "../components/Skeleton";
import TimePicker from "../components/TimePicker";
import { STATUS_POLL_SECONDS } from "../config";
import { useChosenTime } from "../hooks/useChosenTime";
import { useFetch } from "../hooks/useFetch";
import { FACILITY_LABELS, ROOM_TYPE_LABELS } from "../roomLabels";
import type { FetchResult } from "../types";
import styles from "./RoomPage.module.css";

const NOT_FOUND = "not-found";
const HTTP_BAD_REQUEST = 400;
const HTTP_NOT_FOUND = 404;

// A room that doesn't exist is an answer, not a failure: trying again wouldn't help
async function loadRoom(
  id: string,
  at?: string,
): Promise<FetchResult<RoomDetails | typeof NOT_FOUND>> {
  const roomId = Number(id);
  if (!Number.isSafeInteger(roomId)) return { status: "success", data: NOT_FOUND };
  const result = await getRoom(roomId, at);
  const isMissing =
    result.status === "error" &&
    (result.httpStatus === HTTP_NOT_FOUND || result.httpStatus === HTTP_BAD_REQUEST);
  return isMissing ? { status: "success", data: NOT_FOUND } : result;
}

export default function RoomPage() {
  const { id = "" } = useParams();
  const { chosenTime, setChosenTime, search } = useChosenTime();
  const at = chosenTime ? toUtc(chosenTime) : undefined;
  const roomRequest = useFetch(() => loadRoom(id, at), [id, at]);
  const buildingsRequest = useFetch(() => getBuildings(), []);
  const { data: room, reload: reloadRoom } = roomRequest;

  // BR-N01: the seat counter stays up to date without refreshing the page
  useEffect(() => {
    const timerId = setInterval(reloadRoom, STATUS_POLL_SECONDS * 1000);
    return () => clearInterval(timerId);
  }, [reloadRoom]);

  if (room === NOT_FOUND) {
    return (
      <EmptyState title="Room not found" message="It may have been removed, or the address is wrong.">
        <ButtonLink to={`/${search}`}>Back to all rooms</ButtonLink>
      </EmptyState>
    );
  }
  if (!room) {
    if (roomRequest.error && !roomRequest.loading) {
      return <ErrorMessage message={roomRequest.error} onRetry={reloadRoom} />;
    }
    return (
      <div className={styles.page} role="status">
        <span className="visually-hidden">Loading the room</span>
        <Skeleton width="14rem" height="2.5rem" />
        <Skeleton height="12rem" />
        <Skeleton height="12rem" />
      </div>
    );
  }

  const building = buildingsRequest.data?.find((candidate) => candidate.id === room.buildingId);
  const { date, time } = chosenTime ?? getCampusNow();
  const fillStyle: CSSProperties = {
    transform: `scaleX(${Math.min(room.occupancy / room.capacity, 1)})`,
    backgroundColor: `var(--status-${room.status})`,
  };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link to={`/${search}`}>All rooms</Link>
        <div className={styles.titleRow}>
          <h1>{room.name}</h1>
          <Badge status={room.status} />
        </div>
        {room.description && <p className={styles.description}>{room.description}</p>}
      </header>

      {roomRequest.error && (
        <ErrorMessage
          message="Live updates are paused, so this may be out of date."
          onRetry={reloadRoom}
        />
      )}

      <div className={styles.columns}>
        <div className={styles.column}>
          <Card>
            <section className={styles.section} aria-labelledby="seats-heading">
              <h2 id="seats-heading" className={styles.heading}>
                {chosenTime ? `Seats on ${describeCampusTime(chosenTime)}` : "Seats now"}
              </h2>
              <p className={styles.seats} aria-live="polite">
                <strong>{room.occupancy}</strong> of {room.capacity} seats taken
              </p>
              <div className={styles.track} aria-hidden="true">
                <div className={styles.fill} style={fillStyle} />
              </div>
              <TimePicker value={chosenTime} onChange={setChosenTime} />
              <BookRoom room={room} />
            </section>
          </Card>

          <Card>
            <section className={styles.section} aria-labelledby="details-heading">
              <h2 id="details-heading" className={styles.heading}>
                Details
              </h2>
              <dl className={styles.details}>
                <div>
                  <dt>Building</dt>
                  <dd>{building?.name ?? "…"}</dd>
                </div>
                <div>
                  <dt>Floor</dt>
                  <dd>{FLOOR_NAMES[room.floor] ?? `Floor ${room.floor}`}</dd>
                </div>
                <div>
                  <dt>Type</dt>
                  <dd>{ROOM_TYPE_LABELS[room.type]}</dd>
                </div>
                <div>
                  <dt>Capacity</dt>
                  <dd>{room.capacity} seats</dd>
                </div>
                <div>
                  <dt>Faculty</dt>
                  <dd>{room.faculty}</dd>
                </div>
                <div>
                  <dt>Facilities</dt>
                  <dd>
                    {room.facilities.length > 0
                      ? room.facilities.map((facility) => FACILITY_LABELS[facility]).join(", ")
                      : "Not listed yet"}
                  </dd>
                </div>
              </dl>
            </section>
          </Card>
        </div>

        <div className={styles.column}>
          <Card>
            <section className={styles.section} aria-labelledby="schedule-heading">
              <h2 id="schedule-heading" className={styles.heading}>
                {date === getCampusNow().date ? "Today's schedule" : `Schedule on ${describeDay(date)}`}
              </h2>
              <RoomSchedule entries={room.todaySchedule} time={time} />
            </section>
          </Card>

          <Card>
            <section className={styles.section} aria-labelledby="notes-heading">
              <h2 id="notes-heading" className={styles.heading}>
                Notes
              </h2>
              <RoomNotes roomId={room.id} />
            </section>
          </Card>

          <Card>
            <section className={styles.section} aria-labelledby="reviews-heading">
              <h2 id="reviews-heading" className={styles.heading}>
                Reviews
              </h2>
              <RoomReviews roomId={room.id} />
            </section>
          </Card>
        </div>
      </div>
    </div>
  );
}
