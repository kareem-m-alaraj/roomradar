import { useId } from "react";
import { FLOOR_NAMES } from "../campus/campusData";
import { NO_FILTERS } from "../roomFilters";
import type { RoomFilterValues, SortOrder } from "../roomFilters";
import { FACILITY_LABELS, ROOM_TYPE_LABELS } from "../roomLabels";
import type { Building, Facility, RoomType, RoomWithStatus } from "../types";
import Button from "./Button";
import Card from "./Card";
import Icon from "./Icon";
import styles from "./FilterPanel.module.css";

type FilterPanelProps = {
  rooms: RoomWithStatus[]; // all rooms, to know which floors and faculties there are
  buildings: Building[];
  availableCount: number; // the rooms in the list below the map
  value: RoomFilterValues;
  onChange: (value: RoomFilterValues) => void;
};

const ALL = "all";
const ROOM_TYPES = Object.keys(ROOM_TYPE_LABELS) as RoomType[];
const FACILITIES = Object.keys(FACILITY_LABELS) as Facility[];

const SORT_LABELS: Record<SortOrder, string> = {
  "code": "Room number",
  "free-seats": "Most free seats",
  "closest-floor": "Closest to the ground floor",
};

function isFiltered(filters: RoomFilterValues) {
  const { type, buildingId, floor, faculty, facilities, onlyAvailable } = filters;
  return (
    type !== null ||
    buildingId !== null ||
    floor !== null ||
    faculty !== null ||
    facilities.length > 0 ||
    onlyAvailable
  );
}

// BR-F02, BR-F03, BR-F05. The filters themselves are state of HomePage (lifting state up),
// because the map and the list need them too.
export default function FilterPanel({
  rooms,
  buildings,
  availableCount,
  value,
  onChange,
}: FilterPanelProps) {
  const id = useId();
  const floors = [...new Set(rooms.map((room) => room.floor))].sort((a, b) => a - b);
  const faculties = [...new Set(rooms.map((room) => room.faculty))].sort();

  function change(changes: Partial<RoomFilterValues>) {
    onChange({ ...value, ...changes });
  }

  // Adds the facility when it isn't chosen yet, and takes it out when it is
  function toggleFacility(facility: Facility) {
    const isChosen = value.facilities.includes(facility);
    change({
      facilities: isChosen
        ? value.facilities.filter((chosen) => chosen !== facility)
        : [...value.facilities, facility],
    });
  }

  return (
    <Card className={styles.panel}>
      <section className={styles.content} aria-label="Filter and sort the rooms">
        <div className={styles.fields}>
          <div className={styles.field}>
            <label htmlFor={`${id}-type`}>Type</label>
            <select
              id={`${id}-type`}
              className={styles.input}
              value={value.type ?? ALL}
              onChange={(event) =>
                change({ type: ROOM_TYPES.find((type) => type === event.target.value) ?? null })
              }
            >
              <option value={ALL}>All types</option>
              {ROOM_TYPES.map((type) => (
                <option key={type} value={type}>
                  {ROOM_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.field}>
            <label htmlFor={`${id}-building`}>Building</label>
            <select
              id={`${id}-building`}
              className={styles.input}
              value={value.buildingId ?? ALL}
              onChange={(event) =>
                change({
                  buildingId: event.target.value === ALL ? null : Number(event.target.value),
                })
              }
            >
              <option value={ALL}>All buildings</option>
              {buildings.map((building) => (
                <option key={building.id} value={building.id}>
                  {building.name}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.field}>
            <label htmlFor={`${id}-floor`}>Floor</label>
            <select
              id={`${id}-floor`}
              className={styles.input}
              value={value.floor ?? ALL}
              onChange={(event) =>
                change({ floor: event.target.value === ALL ? null : Number(event.target.value) })
              }
            >
              <option value={ALL}>All floors</option>
              {floors.map((floor) => (
                <option key={floor} value={floor}>
                  {FLOOR_NAMES[floor] ?? `Floor ${floor}`}
                </option>
              ))}
            </select>
          </div>

          {/* With only one faculty in the database there is nothing to choose */}
          {faculties.length > 1 && (
            <div className={styles.field}>
              <label htmlFor={`${id}-faculty`}>Faculty</label>
              <select
                id={`${id}-faculty`}
                className={styles.input}
                value={value.faculty ?? ALL}
                onChange={(event) =>
                  change({ faculty: event.target.value === ALL ? null : event.target.value })
                }
              >
                <option value={ALL}>All faculties</option>
                {faculties.map((faculty) => (
                  <option key={faculty} value={faculty}>
                    {faculty}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className={styles.field}>
            <label htmlFor={`${id}-sort`}>Sort the list by</label>
            <select
              id={`${id}-sort`}
              className={styles.input}
              value={value.sortBy}
              onChange={(event) => change({ sortBy: event.target.value as SortOrder })}
            >
              {Object.entries(SORT_LABELS).map(([order, label]) => (
                <option key={order} value={order}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <fieldset className={styles.facilities}>
          <legend>Facilities</legend>
          <div className={styles.chips}>
            {FACILITIES.map((facility) => {
              const isChosen = value.facilities.includes(facility);
              const count = rooms.filter((room) => room.facilities.includes(facility)).length;
              return (
                <label key={facility} className={styles.chip}>
                  <input
                    type="checkbox"
                    className="visually-hidden"
                    checked={isChosen}
                    disabled={count === 0 && !isChosen} // it would only lead to an empty list
                    onChange={() => toggleFacility(facility)}
                  />
                  {isChosen && <Icon name="check" size={16} />}
                  {FACILITY_LABELS[facility]}
                  <span className={styles.count}>{count}</span>
                  <span className="visually-hidden">{count === 1 ? "room" : "rooms"}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className={styles.result}>
          <label className={styles.checkbox}>
            <input
              type="checkbox"
              checked={value.onlyAvailable}
              onChange={(event) => change({ onlyAvailable: event.target.checked })}
            />
            Hide busy rooms on the map
          </label>
          <p aria-live="polite">
            {availableCount === 1 ? "1 room is available" : `${availableCount} rooms are available`}
          </p>
          {isFiltered(value) && (
            <Button variant="ghost" onClick={() => onChange({ ...NO_FILTERS, sortBy: value.sortBy })}>
              Clear filters
            </Button>
          )}
        </div>
      </section>
    </Card>
  );
}
