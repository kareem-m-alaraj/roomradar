import { useId, useState } from "react";
import type { FormEvent } from "react";
import { FLOOR_NAMES } from "../campus/campusData";
import {
  EMPTY_ROOM,
  getFloorOptions,
  LOWEST_ACCEPTED_FLOOR,
  toNewRoom,
  toRoomFormValues,
  validateRoom,
} from "../roomForm";
import type { RoomFormErrors, RoomFormValues } from "../roomForm";
import { FACILITY_LABELS, ROOM_TYPE_LABELS } from "../roomLabels";
import type { Building, Facility, NewRoom, Room, RoomType } from "../types";
import Button from "./Button";
import ErrorMessage from "./ErrorMessage";
import FormField from "./FormField";
import styles from "./RoomForm.module.css";

type RoomFormProps = {
  room: Room | null; // the room to edit; null for a new one
  rooms: Room[];
  buildings: Building[];
  isSaving: boolean;
  saveError: string | null;
  onSave: (room: NewRoom) => void;
  onCancel: () => void;
};

const ROOM_TYPES = Object.keys(ROOM_TYPE_LABELS) as RoomType[];
const FACILITIES = Object.keys(FACILITY_LABELS) as Facility[];

const FLOOR_HINT = "Floors below the first can't be chosen, because the server doesn't accept them yet.";
const LOW_FLOOR_HINT = "If you save another floor, you can't change it back here.";

export default function RoomForm({
  room,
  rooms,
  buildings,
  isSaving,
  saveError,
  onSave,
  onCancel,
}: RoomFormProps) {
  const id = useId();
  const [values, setValues] = useState<RoomFormValues>(room ? toRoomFormValues(room) : EMPTY_ROOM);
  const [errors, setErrors] = useState<RoomFormErrors>({});

  const floors = findFloors(values.buildingId);
  const faculties = [...new Set(rooms.map(({ faculty }) => faculty))].sort();
  const isOnLowFloor = room !== null && room.floor < LOWEST_ACCEPTED_FLOOR;

  function findFloors(buildingId: string): number[] {
    return getFloorOptions(
      buildings.find((building) => String(building.id) === buildingId),
      room,
    );
  }

  function change(changes: Partial<RoomFormValues>) {
    setValues((prev) => ({ ...prev, ...changes }));
    setErrors({});
  }

  // The new building may have fewer floors
  function handleBuildingChange(buildingId: string) {
    const isFloorThere = findFloors(buildingId).map(String).includes(values.floor);
    change({ buildingId, floor: isFloorThere ? values.floor : "" });
  }

  function toggleFacility(facility: Facility) {
    change({
      facilities: values.facilities.includes(facility)
        ? values.facilities.filter((chosen) => chosen !== facility)
        : [...values.facilities, facility],
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const newErrors = validateRoom(values, rooms.filter((other) => other.id !== room?.id));
    setErrors(newErrors);
    if (Object.keys(newErrors).length === 0) onSave(toNewRoom(values));
  }

  // The attributes that connect a control to its label and its error message
  function getFieldProps(name: keyof RoomFormValues) {
    return {
      id: `${id}-${name}`,
      disabled: isSaving,
      "aria-invalid": errors[name] !== undefined,
      "aria-describedby": `${id}-${name}-error`,
    };
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <div className={styles.fields}>
        <FormField id={`${id}-name`} label="Name" error={errors.name}>
          <input
            {...getFieldProps("name")}
            placeholder="Room A F1.3"
            value={values.name}
            onChange={(event) => change({ name: event.target.value })}
          />
        </FormField>
        <FormField id={`${id}-code`} label="Code" error={errors.code}>
          <input
            {...getFieldProps("code")}
            placeholder="A F1.3"
            value={values.code}
            onChange={(event) => change({ code: event.target.value })}
          />
        </FormField>
        <FormField id={`${id}-buildingId`} label="Building" error={errors.buildingId}>
          <select
            {...getFieldProps("buildingId")}
            value={values.buildingId}
            onChange={(event) => handleBuildingChange(event.target.value)}
          >
            <option value="" disabled>
              Choose a building
            </option>
            {buildings.map((building) => (
              <option key={building.id} value={building.id}>
                {building.name}
              </option>
            ))}
          </select>
        </FormField>
        <FormField
          id={`${id}-floor`}
          label="Floor"
          hint={isOnLowFloor ? LOW_FLOOR_HINT : FLOOR_HINT}
          error={errors.floor}
        >
          <select
            {...getFieldProps("floor")}
            value={values.floor}
            onChange={(event) => change({ floor: event.target.value })}
          >
            <option value="" disabled>
              {values.buildingId === "" ? "Choose a building first" : "Choose a floor"}
            </option>
            {floors.map((floor) => (
              <option key={floor} value={floor}>
                {FLOOR_NAMES[floor] ?? `Floor ${floor}`}
              </option>
            ))}
          </select>
        </FormField>
        <FormField id={`${id}-type`} label="Type">
          <select
            {...getFieldProps("type")}
            value={values.type}
            onChange={(event) => change({ type: event.target.value as RoomType })}
          >
            {ROOM_TYPES.map((type) => (
              <option key={type} value={type}>
                {ROOM_TYPE_LABELS[type]}
              </option>
            ))}
          </select>
        </FormField>
        <FormField id={`${id}-capacity`} label="Seats" error={errors.capacity}>
          <input
            {...getFieldProps("capacity")}
            type="number"
            min={1}
            value={values.capacity}
            onChange={(event) => change({ capacity: event.target.value })}
          />
        </FormField>
      </div>

      <FormField id={`${id}-faculty`} label="Faculty" error={errors.faculty}>
        <input
          {...getFieldProps("faculty")}
          list={`${id}-faculties`}
          value={values.faculty}
          onChange={(event) => change({ faculty: event.target.value })}
        />
      </FormField>
      <datalist id={`${id}-faculties`}>
        {faculties.map((faculty) => (
          <option key={faculty} value={faculty} />
        ))}
      </datalist>
      <FormField id={`${id}-description`} label="Description (optional)">
        <input
          {...getFieldProps("description")}
          value={values.description}
          onChange={(event) => change({ description: event.target.value })}
        />
      </FormField>

      <fieldset className={styles.checkboxes} disabled={isSaving}>
        <legend>Facilities</legend>
        {FACILITIES.map((facility) => (
          <label key={facility} className={styles.checkbox}>
            <input
              type="checkbox"
              checked={values.facilities.includes(facility)}
              onChange={() => toggleFacility(facility)}
            />
            {FACILITY_LABELS[facility]}
          </label>
        ))}
      </fieldset>
      <label className={styles.checkbox}>
        <input
          type="checkbox"
          checked={values.isOutOfService}
          onChange={(event) => change({ isOutOfService: event.target.checked })}
          disabled={isSaving}
        />
        Out of service, so nobody can book it
      </label>

      {/* On a phone the marked fields can be above the visible part of the form */}
      {Object.keys(errors).length > 0 && <ErrorMessage message="Please check the marked fields." />}
      {saveError && <ErrorMessage message={saveError} />}

      <div className={styles.buttons}>
        <Button type="submit" isLoading={isSaving}>
          {isSaving ? "Saving…" : room ? "Save changes" : "Add room"}
        </Button>
        <Button variant="ghost" onClick={onCancel} disabled={isSaving}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
