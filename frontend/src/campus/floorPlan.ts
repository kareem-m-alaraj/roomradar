// The measurements of a building, the same for A and B.
// x goes from left to right, y goes up and z goes towards the front door.
import type { PlacedRoom, Slot } from "./campusData";

export type Rectangle = { x0: number; x1: number; z0: number; z1: number };
export type Side = "back" | "front" | "left" | "right";
export type RoomPlan = Rectangle & { doorSide: Side };

export const FLOOR_HEIGHT = 3.8;
export const HALF_WIDTH = 26;
export const BACK = -25;
export const UPPER_FRONT = 20; // the two top floors step back
export const LOWER_FRONT = 22; // the wall behind the columns
export const WING_FRONT = 25;
export const ROOF_HEIGHT = FLOOR_HEIGHT * 4;
export const ATRIUM: Rectangle = { x0: -12, x1: 12, z0: -11, z1: 6 };
export const STREET_LEVEL = -FLOOR_HEIGHT - 0.12; // the plaza is one floor above the street

const BACK_ROOM_WIDTH = 10.4;
const FRONT_ROOM_WIDTH = 10.5;
const FRONT_ROOM_STARTS = [-26, -15.5, 5, 15.5];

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

export function getRoomPlan({ slots, half, floor }: PlacedRoom): RoomPlan {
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
