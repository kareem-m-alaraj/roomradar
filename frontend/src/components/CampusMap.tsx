import { useEffect, useMemo, useRef, useState } from "react";
import type { CampusScene, CampusView } from "../campus/campusScene";
import {
  BUILDING_CODES,
  FLOOR_NAMES,
  FLOORS,
  placedRooms,
  UNKNOWN_ROOM_NAME,
} from "../campus/campusData";
import type { BuildingCode, PlacedRoom } from "../campus/campusData";
import { useTheme } from "../hooks/useTheme";
import { isAvailable } from "../roomFilters";
import type { RoomStatus, RoomWithStatus } from "../types";
import Badge from "./Badge";
import Button from "./Button";
import ButtonLink from "./ButtonLink";
import styles from "./CampusMap.module.css";
import ErrorMessage from "./ErrorMessage";
import Spinner from "./Spinner";

type CampusMapProps = {
  rooms: RoomWithStatus[];
  matchingRooms: RoomWithStatus[]; // the rooms that pass the filters: only these get a colour
  search: string; // added to the links, so the room page shows the same chosen time
};

const FIRST_FLOOR = 1;
const PLAIN_ROOM_NAME = "Classroom"; // says nothing special, so it isn't written on the map

// "A F1.24" becomes "F1.24", because the building is already open
function getShortName({ code, name }: PlacedRoom): string {
  return code ? code.slice(2) : name;
}

// The database has the real name of a room. The name on the map is for places that aren't in the
// database, and for rooms that don't have a special name there.
function getRoomName(placedRoom: PlacedRoom, room?: RoomWithStatus): string {
  return room?.description || placedRoom.name;
}

export default function CampusMap({ rooms, matchingRooms, search }: CampusMapProps) {
  const { theme } = useTheme();
  const [scene, setScene] = useState<CampusScene | null>(null);
  const [hasError, setHasError] = useState(false);
  const [view, setView] = useState<CampusView>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const labelLayerRef = useRef<HTMLDivElement>(null);

  // A room on the map and a room from the server belong together when they have the same code
  const roomsByCode = useMemo(() => new Map(rooms.map((room) => [room.code, room])), [rooms]);
  const findRoom = (placedRoom: PlacedRoom) => roomsByCode.get(placedRoom.code ?? "");
  const matchingCodes = useMemo(
    () => new Set(matchingRooms.map((room) => room.code)),
    [matchingRooms],
  );
  const isMatching = (placedRoom: PlacedRoom) => matchingCodes.has(placedRoom.code ?? "");

  function openFloor(building: BuildingCode, floor: number) {
    setView({ building, floor });
    setSelectedId(null);
  }

  // Opens the first floor, or another one when the filters only leave rooms there
  function openBuilding(building: BuildingCode) {
    const matchingFloors = placedRooms
      .filter((placedRoom) => placedRoom.building === building && isMatching(placedRoom))
      .map((placedRoom) => placedRoom.floor);
    const hasMatch = matchingFloors.length === 0 || matchingFloors.includes(FIRST_FLOOR);
    openFloor(building, hasMatch ? FIRST_FLOOR : matchingFloors[0]);
  }

  // The 3D scene is created only once, so it reads the newest version of the function from here
  const openBuildingRef = useRef(openBuilding);
  useEffect(() => {
    openBuildingRef.current = openBuilding;
  });

  function openCampus() {
    setView(null);
    setSelectedId(null);
  }

  // The 3D code is big, so it is only downloaded when the map appears
  useEffect(() => {
    let isCurrent = true;
    let newScene: CampusScene | null = null;

    async function loadScene() {
      const container = containerRef.current;
      const labelLayer = labelLayerRef.current;
      if (!container || !labelLayer) return;
      try {
        const { createCampusScene } = await import("../campus/campusScene");
        if (!isCurrent) return;
        newScene = await createCampusScene({
          container,
          labelLayer,
          onBuildingClick: (building) => openBuildingRef.current(building),
          onRoomClick: setSelectedId,
        });
        if (isCurrent) setScene(newScene);
        else newScene.dispose();
      } catch {
        if (isCurrent) setHasError(true); // for example a browser without WebGL
      }
    }

    loadScene();
    return () => {
      isCurrent = false;
      newScene?.dispose();
      setScene(null);
    };
  }, []);

  useEffect(() => {
    scene?.setTheme(theme).catch(() => setHasError(true));
  }, [scene, theme]);

  useEffect(() => {
    scene?.showView(view);
  }, [scene, view]);

  // Runs again after every update from the server, so the colours stay live
  useEffect(() => {
    const statuses = new Map<string, RoomStatus>();
    for (const placedRoom of placedRooms) {
      const room = roomsByCode.get(placedRoom.code ?? "");
      if (room && matchingCodes.has(room.code)) statuses.set(placedRoom.id, room.status);
    }
    scene?.showStatuses(statuses, selectedId);
  }, [scene, view, theme, roomsByCode, matchingCodes, selectedId]);

  const selectedPlace = placedRooms.find((placedRoom) => placedRoom.id === selectedId);
  const selectedRoom = selectedPlace && findRoom(selectedPlace);

  // Important labels first: the map hides a label that would cover an earlier one
  const visibleRooms = placedRooms
    .filter(
      (placedRoom) =>
        placedRoom.building === view?.building &&
        placedRoom.floor === view.floor &&
        placedRoom.name !== UNKNOWN_ROOM_NAME &&
        (!findRoom(placedRoom) || isMatching(placedRoom) || placedRoom.id === selectedId),
    )
    .sort((first, second) => getImportance(second) - getImportance(first));

  function getImportance(placedRoom: PlacedRoom): number {
    if (placedRoom.id === selectedId) return 2;
    return findRoom(placedRoom) ? 1 : 0;
  }

  function countAvailable(building: BuildingCode): number {
    return placedRooms.filter((placedRoom) => {
      const room = placedRoom.building === building && findRoom(placedRoom);
      return room && isMatching(placedRoom) && isAvailable(room);
    }).length;
  }

  function describeAvailable(building: BuildingCode): string {
    const count = countAvailable(building);
    return `${count} ${count === 1 ? "room" : "rooms"} available`;
  }

  function getHint(): string {
    if (!view) return "Choose a building to look inside. Drag to turn the map.";
    if (visibleRooms.some(isMatching)) return "Choose a room to see how many seats are taken.";
    const hasBookableRoom = placedRooms.some(
      (placedRoom) =>
        placedRoom.building === view.building &&
        placedRoom.floor === view.floor &&
        findRoom(placedRoom),
    );
    return hasBookableRoom
      ? "No room on this floor matches your filters."
      : "No room on this floor can be booked here.";
  }

  function renderSelection() {
    const selectedName = selectedPlace && getRoomName(selectedPlace, selectedRoom);
    if (!selectedPlace) return <p className={styles.hint}>{getHint()}</p>;
    if (!selectedRoom) {
      return (
        <p>
          <strong>{selectedPlace.code ?? selectedPlace.name}</strong>{" "}
          <span className={styles.hint}>
            {selectedPlace.code && `${selectedPlace.name}. `}This room can't be booked here.
          </span>
        </p>
      );
    }
    return (
      <>
        <div className={styles.selectedRoom}>
          <h3>{selectedRoom.name}</h3>
          <Badge status={selectedRoom.status} />
        </div>
        <p className={styles.hint}>
          {selectedName}. Faculty: {selectedRoom.faculty}. {selectedRoom.occupancy} of {selectedRoom.capacity} seats
          taken
        </p>
        <ButtonLink to={`/rooms/${selectedRoom.id}${search}`}>See room {selectedRoom.code}</ButtonLink>
      </>
    );
  }

  if (hasError) {
    return <ErrorMessage message="The 3D map can't open in this browser. You can still use the room list below." />;
  }

  return (
    <section className={styles.campusMap} aria-label="Campus map">
      <div className={styles.stage} ref={containerRef}>
        <div className={styles.labels} ref={labelLayerRef}>
          {!view &&
            BUILDING_CODES.map((building) => (
              <button
                key={building}
                type="button"
                data-anchor={building}
                className={`${styles.label} ${styles.buildingLabel}`}
                onClick={() => openBuilding(building)}
              >
                <strong>Building {building}</strong>
                {describeAvailable(building)}
              </button>
            ))}
          {visibleRooms.map((placedRoom) => {
            const room = findRoom(placedRoom);
            const name = getRoomName(placedRoom, room);
            return (
              <button
                key={placedRoom.id}
                type="button"
                data-anchor={placedRoom.id}
                className={`${styles.label} ${room ? "" : styles.plainLabel}`}
                aria-pressed={placedRoom.id === selectedId}
                onClick={() => setSelectedId(placedRoom.id)}
              >
                {getShortName(placedRoom)}
                {name !== PLAIN_ROOM_NAME && placedRoom.code && (
                  <span className={styles.roomName}>{name}</span>
                )}
                {room && <Badge status={room.status} />}
              </button>
            );
          })}
        </div>
        {!scene && (
          <div className={styles.loading}>
            <Spinner label="Loading the campus map" />
          </div>
        )}
        <div className={styles.zoom}>
          <Button variant="secondary" aria-label="Zoom in" onClick={() => scene?.zoom("in")}>
            +
          </Button>
          <Button variant="secondary" aria-label="Zoom out" onClick={() => scene?.zoom("out")}>
            −
          </Button>
        </div>
      </div>

      <div className={styles.panel}>
        {view && (
          <nav className={styles.floors} aria-label="Floors">
            <Button variant="secondary" onClick={openCampus}>
              Whole campus
            </Button>
            {FLOORS.map((floor) => (
              <Button
                key={floor}
                variant={floor === view.floor ? "primary" : "ghost"}
                aria-label={FLOOR_NAMES[floor]}
                aria-pressed={floor === view.floor}
                onClick={() => openFloor(view.building, floor)}
              >
                {floor === 0 ? "G" : floor}
              </Button>
            ))}
            <h2 className={styles.place}>
              Building {view.building}, {FLOOR_NAMES[view.floor].toLowerCase()}
            </h2>
          </nav>
        )}
        <div className={styles.selection} aria-live="polite">
          {renderSelection()}
        </div>
      </div>
    </section>
  );
}
