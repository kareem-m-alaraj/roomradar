// The measurements of a building, the same for A and B.
// x goes from left to right, y goes up and z goes towards the front door.
import type { BuildingCode, PlacedRoom, Slot } from "./campusData";

export type Rectangle = { x0: number; x1: number; z0: number; z1: number };
export type Side = "back" | "front" | "left" | "right";
export type RoomPlan = Rectangle & {
  doorSide: Side;
  isDoorAtEnd?: boolean; // the door is at the right or front end of its wall, not at the start
};

export const FLOOR_HEIGHT = 3.8;
export const HALF_WIDTH = 26;
export const BACK = -25;
export const UPPER_FRONT = 20; // the two top floors step back
export const LOWER_FRONT = 22; // the wall behind the columns
export const WING_FRONT = 25;
export const ROOF_BACK = 10; // where the open roof of Building A begins
export const ROOF_HEIGHT = FLOOR_HEIGHT * 4;
export const ATRIUM: Rectangle = { x0: -12, x1: 12, z0: -11, z1: 6 };
export const STREET_LEVEL = -FLOOR_HEIGHT - 0.12; // the plaza is one floor above the street

const BACK_ROOM_WIDTH = 10.4;
const FRONT_ROOM_WIDTH = 10.5;
const FRONT_ROOM_STARTS = [-26, -15.5, 5, 15.5];

// Rooms with their own size, by slot and half. Drawn after the evacuation plans on the walls.
type OwnPlans = Record<string, RoomPlan | undefined>;

// The same in both buildings
const BACK_ROOMS: OwnPlans = {
  b1: { x0: -26, x1: -15.75, z0: BACK, z1: -15, doorSide: "front", isDoorAtEnd: true },
  b2: { x0: -15.75, x1: -5.5, z0: BACK, z1: -15, doorSide: "front", isDoorAtEnd: true },
  b3: { x0: -5.5, x1: 4.5, z0: BACK, z1: -14, doorSide: "front" },
  b4: { x0: 4.5, x1: 14, z0: BACK, z1: -15, doorSide: "front" },
  b5: { x0: 14, x1: 26, z0: BACK, z1: -13, doorSide: "left", isDoorAtEnd: true },
  r1: { x0: 16, x1: 26, z0: -13, z1: -6, doorSide: "left" },
};

const OWN_PLANS: Record<BuildingCode, Record<number, OwnPlans | undefined>> = {
  A: {
    1: {
      ...BACK_ROOMS,
      b3: { x0: -5.5, x1: 5.5, z0: BACK, z1: -13.5, doorSide: "front" },
      b4: { x0: 5.5, x1: 16, z0: BACK, z1: -16, doorSide: "front" },
      b5: { x0: 16, x1: 26, z0: BACK, z1: -13, doorSide: "left", isDoorAtEnd: true },
      r1: { x0: 16, x1: 26, z0: -13, z1: -6, doorSide: "left", isDoorAtEnd: true },
      // A corridor runs along each side of the two front classrooms, up to a small office
      f1first: { x0: -26, x1: -16, z0: 10, z1: 17, doorSide: "right" },
      f1second: { x0: -26, x1: -16, z0: 17, z1: WING_FRONT, doorSide: "right" },
      f1third: { x0: -16, x1: -12, z0: 19.5, z1: WING_FRONT, doorSide: "back" },
      f2: { x0: -12, x1: 0, z0: 10, z1: LOWER_FRONT, doorSide: "back" },
      f3: { x0: 0, x1: 12, z0: 10, z1: LOWER_FRONT, doorSide: "back", isDoorAtEnd: true },
      f4first: { x0: 16, x1: 26, z0: 10, z1: 17, doorSide: "left" },
      f4second: { x0: 16, x1: 26, z0: 17, z1: WING_FRONT, doorSide: "left" },
      f4third: { x0: 12, x1: 16, z0: 19.5, z1: WING_FRONT, doorSide: "back", isDoorAtEnd: true },
    },
    2: {
      ...BACK_ROOMS,
      f2first: { x0: -8.4, x1: -4.2, z0: ROOF_BACK, z1: 13.6, doorSide: "back" },
      f2second: { x0: -4.2, x1: 0, z0: ROOF_BACK, z1: 13.6, doorSide: "back" },
      f3first: { x0: 0, x1: 4.2, z0: ROOF_BACK, z1: 13.6, doorSide: "back" },
      f3second: { x0: 4.2, x1: 8.4, z0: ROOF_BACK, z1: 13.6, doorSide: "back" },
    },
  },
  B: {
    1: {
      ...BACK_ROOMS,
      f1first: { x0: -26, x1: -16, z0: 10, z1: 16, doorSide: "right" },
      f1second: { x0: -26, x1: -12.6, z0: 16, z1: WING_FRONT, doorSide: "back", isDoorAtEnd: true },
      f2: { x0: -12.6, x1: -4.5, z0: 10, z1: WING_FRONT, doorSide: "back" },
      f3first: { x0: -4.5, x1: 4.5, z0: 10, z1: LOWER_FRONT, doorSide: "back" },
      f3second: { x0: 4.5, x1: 12.6, z0: 10, z1: WING_FRONT, doorSide: "back", isDoorAtEnd: true },
      f4first: { x0: 16, x1: 26, z0: 10, z1: 16, doorSide: "left" },
      f4second: { x0: 12.6, x1: 26, z0: 16, z1: WING_FRONT, doorSide: "back" },
    },
    2: {
      ...BACK_ROOMS,
      f1first: { x0: -26, x1: -16, z0: 10, z1: 15.5, doorSide: "right" },
      f1second: { x0: -26, x1: -12.6, z0: 15.5, z1: UPPER_FRONT, doorSide: "back", isDoorAtEnd: true },
      f2: { x0: -12.6, x1: -4.5, z0: 10, z1: UPPER_FRONT, doorSide: "back" },
      f3first: { x0: -4.5, x1: 4.5, z0: 10, z1: UPPER_FRONT, doorSide: "back" },
      f3second: { x0: 4.5, x1: 12.6, z0: 10, z1: UPPER_FRONT, doorSide: "back", isDoorAtEnd: true },
      f4first: { x0: 16, x1: 26, z0: 10, z1: 15.5, doorSide: "left" },
      f4second: { x0: 12.6, x1: 26, z0: 15.5, z1: UPPER_FRONT, doorSide: "back" },
    },
  },
};

export function getFrontWall(floor: number): number {
  if (floor >= 2) return UPPER_FRONT;
  return floor === 0 ? LOWER_FRONT : WING_FRONT;
}

function getSlotPlan(slot: Slot, floor: number): RoomPlan {
  const number = Number(slot[1]);
  if (slot.startsWith("b")) {
    const x0 = -HALF_WIDTH + (number - 1) * BACK_ROOM_WIDTH;
    return { x0, x1: x0 + BACK_ROOM_WIDTH, z0: BACK, z1: -15, doorSide: "front" };
  }
  if (slot.startsWith("f")) {
    const x0 = FRONT_ROOM_STARTS[number - 1];
    return { x0, x1: x0 + FRONT_ROOM_WIDTH, z0: 10, z1: getFrontWall(floor), doorSide: "back" };
  }
  const depth = number === 1 ? { z0: -15, z1: -6 } : { z0: 3, z1: 10 };
  return slot.startsWith("l")
    ? { x0: -HALF_WIDTH, x1: -16, ...depth, doorSide: "right" }
    : { x0: 16, x1: HALF_WIDTH, ...depth, doorSide: "left" };
}

export function getRoomPlan({ building, slots, half, floor }: PlacedRoom): RoomPlan {
  const ownPlans = OWN_PLANS[building][floor];
  const firstPlan = ownPlans?.[slots[0] + (half ?? "")];
  const lastPlan = ownPlans?.[slots[slots.length - 1] + (half ?? "")];
  if (firstPlan && lastPlan) return { ...firstPlan, x1: lastPlan.x1 };

  const plan = getSlotPlan(slots[0], floor);
  plan.x1 = getSlotPlan(slots[slots.length - 1], floor).x1;
  if (!half) return plan;

  // Front and back rooms are split left and right, side rooms are split back and front
  if (slots[0].startsWith("f") || slots[0].startsWith("b")) {
    const middle = (plan.x0 + plan.x1) / 2;
    return half === "first" ? { ...plan, x1: middle } : { ...plan, x0: middle };
  }
  const middle = (plan.z0 + plan.z1) / 2;
  return half === "first" ? { ...plan, z1: middle } : { ...plan, z0: middle };
}
