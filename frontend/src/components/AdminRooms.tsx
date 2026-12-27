import { useState } from "react";
import { createRoom, deleteRoom, getBuildings, getRooms, updateRoom } from "../api";
import { FLOOR_NAMES } from "../campus/campusData";
import { useFetch } from "../hooks/useFetch";
import { useToast } from "../hooks/useToast";
import { getRoomChanges } from "../roomForm";
import { ROOM_TYPE_LABELS } from "../roomLabels";
import type { NewRoom, Room } from "../types";
import AdminList from "./AdminList";
import AdminRow from "./AdminRow";
import styles from "./AdminRooms.module.css";
import Button from "./Button";
import FormField from "./FormField";
import FormModal from "./FormModal";
import RoomForm from "./RoomForm";

// BR-U03: add, edit and delete rooms, and take them out of service (BR-R06)
export default function AdminRooms() {
  const { showToast } = useToast();
  const { data: rooms, loading, error, reload } = useFetch(() => getRooms(), []);
  const {
    data: buildings,
    error: buildingsError,
    reload: reloadBuildings,
  } = useFetch(getBuildings, []);
  const [search, setSearch] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editedRoom, setEditedRoom] = useState<Room | null>(null); // null while adding a new one
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [busyRoomId, setBusyRoomId] = useState<number | null>(null);

  const searchText = search.trim().toLowerCase();
  const matchingRooms = (rooms ?? []).filter((room) =>
    `${room.name} ${room.code} ${getBuildingName(room)} ${room.description ?? ""}`
      .toLowerCase()
      .includes(searchText),
  );

  function getBuildingName({ buildingId }: Room): string {
    return buildings?.find((building) => building.id === buildingId)?.name ?? "";
  }

  function describeRoom(room: Room): string[] {
    const floor = FLOOR_NAMES[room.floor] ?? `Floor ${room.floor}`;
    const lines = [
      `${getBuildingName(room)}, ${floor.toLowerCase()}`,
      `${ROOM_TYPE_LABELS[room.type]}, seats: ${room.capacity}`,
    ];
    return room.description ? [...lines, room.description] : lines;
  }

  function openForm(room: Room | null) {
    setEditedRoom(room);
    setSaveError(null);
    setIsFormOpen(true);
  }

  async function handleSave(room: NewRoom) {
    const changes = editedRoom ? getRoomChanges(editedRoom, room) : null;
    if (changes && Object.keys(changes).length === 0) {
      setIsFormOpen(false);
      showToast("info", "Nothing was changed.");
      return;
    }

    setIsSaving(true);
    setSaveError(null);
    const result =
      editedRoom && changes ? await updateRoom(editedRoom.id, changes) : await createRoom(room);
    setIsSaving(false);
    if (result.status === "error") {
      setSaveError(result.message); // the form stays open with everything that was typed
      return;
    }
    setIsFormOpen(false);
    showToast("success", `${result.data.name} has been ${editedRoom ? "updated" : "added"}.`);
    reload();
  }

  async function handleServiceToggle({ id, name, isOutOfService }: Room) {
    setBusyRoomId(id);
    const result = await updateRoom(id, { isOutOfService: !isOutOfService });
    setBusyRoomId(null);
    if (result.status === "success") {
      showToast("success", `${name} is ${isOutOfService ? "back in service" : "out of service"}.`);
    } else {
      showToast("error", result.message);
    }
    reload();
  }

  async function handleDelete({ id, name }: Room) {
    const warning = `Delete ${name}? Its bookings, classes, reviews and notes are deleted too. This can't be undone.`;
    if (!confirm(warning)) return; // BR-B19
    setBusyRoomId(id);
    const result = await deleteRoom(id);
    setBusyRoomId(null);
    if (result.status === "success") showToast("success", `${name} has been deleted.`);
    else showToast("error", result.message);
    reload(); // after an error too: another admin may have deleted it already
  }

  return (
    <section className={styles.section} aria-labelledby="rooms-heading">
      <header className={styles.header}>
        <h2 id="rooms-heading">Rooms</h2>
        <Button onClick={() => openForm(null)} disabled={!rooms || !buildings}>
          Add a room
        </Button>
      </header>

      <FormField id="room-search" label="Search">
        <input
          id="room-search"
          type="search"
          placeholder="Name, building or description"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </FormField>

      <AdminList
        isLoaded={rooms !== null && buildings !== null}
        loading={loading}
        error={error ?? buildingsError}
        onRetry={() => {
          reload();
          reloadBuildings();
        }}
        emptyMessage={matchingRooms.length === 0 ? "No rooms found." : null}
      >
        {matchingRooms.map((room) => (
          <AdminRow
            key={room.id}
            title={room.name}
            label={room.isOutOfService ? "Out of service" : undefined}
            details={describeRoom(room)}
          >
            <Button
              variant="secondary"
              onClick={() => openForm(room)}
              disabled={busyRoomId === room.id}
            >
              Edit<span className="visually-hidden"> {room.name}</span>
            </Button>
            <Button
              variant="secondary"
              onClick={() => handleServiceToggle(room)}
              disabled={busyRoomId === room.id}
            >
              {room.isOutOfService ? "Put back in service" : "Mark out of service"}
              <span className="visually-hidden"> {room.name}</span>
            </Button>
            <Button
              variant="ghost"
              onClick={() => handleDelete(room)}
              disabled={busyRoomId === room.id}
            >
              Delete<span className="visually-hidden"> {room.name}</span>
            </Button>
          </AdminRow>
        ))}
      </AdminList>

      <FormModal
        title={editedRoom ? `Edit ${editedRoom.name}` : "Add a room"}
        isOpen={isFormOpen}
        isSaving={isSaving}
        onClose={() => setIsFormOpen(false)}
      >
        <RoomForm
          room={editedRoom}
          rooms={rooms ?? []}
          buildings={buildings ?? []}
          isSaving={isSaving}
          saveError={saveError}
          onSave={handleSave}
          onCancel={() => setIsFormOpen(false)}
        />
      </FormModal>
    </section>
  );
}
