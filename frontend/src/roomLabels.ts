import type { ClassKind, Facility, RoomType } from "./types";

// What people read for the short values from the API
export const ROOM_TYPE_LABELS: Record<RoomType, string> = {
  "classroom": "Classroom",
  "computer-lab": "Computer lab",
  "amphitheatre": "Amphitheatre",
};

export const FACILITY_LABELS: Record<Facility, string> = {
  "projector": "Projector",
  "whiteboard": "Whiteboard",
  "sockets": "Sockets",
  "air-conditioning": "Air conditioning",
  "computers": "Computers",
};

export const CLASS_KIND_LABELS: Record<ClassKind, string> = {
  "lecture": "Lecture",
  "tutorial": "Tutorial",
  "exam": "Exam",
};
