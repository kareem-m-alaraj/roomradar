// Around the plaza: streets, parking, sports fields and simple versions of the neighbours.
// Positions come from OpenStreetMap: x goes east and y goes north, in metres.
import * as THREE from "three";
import { STREET_LEVEL } from "./floorPlan";
import { matte, PAINT } from "./materials";
import type { Paint } from "./materials";
import { BoxList, createCanvas, createCanvasTexture, scatter } from "./shapes";
import { createCrowns } from "./trees";
import type { Crown } from "./trees";

type Point = [x: number, y: number];
type Area = [west: number, south: number, east: number, north: number];
type Neighbour = {
  areas: Area[];
  height: number;
  storeys: number;
  wall: Paint;
  hasRedCanopy: boolean;
  hasOrangePanels: boolean;
};

const ROADS: Point[][] = [
  [[-15, 62], [-15, -6], [48, -7], [71, -28], [92, -34], [118, -35], [128, -20], [128, 50], [120, 60], [116, 97], [97, 122], [68, 125], [50, 119], [9, 109], [-22, 96], [-60, 82], [-70, 45], [-78, 27]],
  [[-15, 25], [-78, 27], [-115, 31]], // the avenue with the flags
];
const PATHS: Point[][] = [
  [[63, 50], [58, 60], [58, 97], [64, 122]],
  [[63, 0], [63, -18]],
  [[84, -33], [82, -72]],
  [[56, -14], [58, -70], [66, -72]],
];
const PARKING: Area = [-58, 50, -21, 74];
const BASKETBALL: Area = [15, -70, 53, -26];
const FOOTBALL: Area = [-66, -147, 6, -42];
const MOSQUE: Area = [95, -58, 107, -46];
const PLAZA_AND_BUILDINGS: Area = [-1, 0, 125, 102];
const NEIGHBOURS: Neighbour[] = [
  { // Research and Development Center
    areas: [[64, 62, 96, 76], [64, 76, 81.5, 94]],
    height: 8.4, storeys: 2, wall: matte(0xb9bec2), hasRedCanopy: true, hasOrangePanels: false,
  },
  { // dormitory
    areas: [[66, -94, 98, -73], [95, -116, 114, -82]],
    height: 13.5, storeys: 4, wall: matte(0xeee6d2), hasRedCanopy: false, hasOrangePanels: true,
  },
];

const GROUND_AREA: Area = [-115, -152, 150, 135];
const PIXELS_PER_METRE = 11;
const HORIZON_RADIUS = 2900;
const GRASS = "#8fae68";
const GRASS_BLADES = ["rgb(120 154 84 / 35%)", "rgb(166 190 120 / 30%)", "rgb(104 138 74 / 30%)"];
const ASPHALT = "#8b8d8e";
const PAVEMENT = "#d3cfc4";
const FIELD_LINE = "#f4f6ee";
const ROAD_YELLOW = "#e8c531";
const CAR_COLORS = [0xf2f3f4, 0x2b2f35, 0x9aa3ab, 0x8c2226, 0x2c4f7c, 0xc9ccd0].map(matte);
const FLAG_COLORS = [0xd23c3c, 0x2f63b5, 0xe7b92f, 0x7b3f98, 0x3f8f58].map(matte);
const TREE_COLORS = [0x6a9150, 0x55803f, 0x7f9f55];
const TREE_ATTEMPTS = 230;

// --- The ground: one big picture with the roads and field lines on it ---

type Pen = CanvasRenderingContext2D;

function drawGrass(pen: Pen, width: number, height: number, bladeCount: number) {
  pen.fillStyle = GRASS;
  pen.fillRect(0, 0, width, height);
  for (let index = 0; index < bladeCount; index++) {
    pen.fillStyle = GRASS_BLADES[index % GRASS_BLADES.length];
    pen.fillRect(scatter(index) * width, scatter(index + 0.3) * height, 5, 5);
  }
}

function drawPath(pen: Pen, points: Point[], width: number, color: string) {
  pen.strokeStyle = color;
  pen.lineWidth = width;
  pen.beginPath();
  points.forEach(([x, y], index) => (index === 0 ? pen.moveTo(x, y) : pen.lineTo(x, y)));
  pen.stroke();
}

function fillArea(pen: Pen, [west, south, east, north]: Area, color: string) {
  pen.fillStyle = color;
  pen.fillRect(west, south, east - west, north - south);
}

function outlineArea(pen: Pen, [west, south, east, north]: Area, color: string, width: number) {
  pen.strokeStyle = color;
  pen.lineWidth = width;
  pen.strokeRect(west, south, east - west, north - south);
}

function drawCircle(pen: Pen, x: number, y: number, radius: number) {
  pen.beginPath();
  pen.arc(x, y, radius, 0, Math.PI * 2);
  pen.stroke();
}

function drawStreets(pen: Pen) {
  fillArea(pen, [0, 0, 54, 50], "#bdb8ac");
  fillArea(pen, [54, 0, 73, 50], PAVEMENT);
  fillArea(pen, [-12, 17, 1, 35], PAVEMENT);
  fillArea(pen, [88, -46, 110, -34], PAVEMENT);
  for (const path of PATHS) drawPath(pen, path, 3.6, PAVEMENT);
  for (const road of ROADS) drawPath(pen, road, 8, "#c9c6bd");
  for (const road of ROADS) drawPath(pen, road, 7.2, ASPHALT);
  for (const y of [21.9, 28.2]) drawPath(pen, [[-20, y], [-76, y + 1.9]], 0.18, ROAD_YELLOW);

  fillArea(pen, PARKING, ASPHALT);
  fillArea(pen, [-22, 58, -14, 64], ASPHALT);
  for (let x = PARKING[0] + 2; x < PARKING[2]; x += 2.7) {
    for (const y of [51, 68]) drawPath(pen, [[x, y], [x, y + 5]], 0.14, "#ffffff");
  }
}

function drawSportsFields(pen: Pen) {
  fillArea(pen, BASKETBALL, "#a3a3a0");
  for (const y of [-68, -46]) {
    outlineArea(pen, [20, y, 48, y + 18], "#ffffff", 0.15);
    drawPath(pen, [[34, y], [34, y + 18]], 0.15, "#ffffff");
    drawCircle(pen, 34, y + 9, 1.8);
  }

  const [west, south, east, north] = FOOTBALL;
  const middleX = (west + east) / 2;
  const middleY = (south + north) / 2;
  for (let stripe = 0; stripe < 10; stripe++) {
    const y = south + stripe * 10.5;
    fillArea(pen, [west, y, east, y + 5.25], "rgb(150 186 104 / 55%)");
  }
  outlineArea(pen, [west + 3, south + 3, east - 3, north - 3], FIELD_LINE, 0.25);
  drawPath(pen, [[west + 3, middleY], [east - 3, middleY]], 0.25, FIELD_LINE);
  drawCircle(pen, middleX, middleY, 9);
  outlineArea(pen, [middleX - 18, south + 3, middleX + 18, south + 18], FIELD_LINE, 0.25);
  outlineArea(pen, [middleX - 18, north - 18, middleX + 18, north - 3], FIELD_LINE, 0.25);
}

function createGround(): THREE.Mesh[] {
  const [west, south, east, north] = GROUND_AREA;
  const { canvas, pen } = createCanvas((east - west) * PIXELS_PER_METRE, (north - south) * PIXELS_PER_METRE);
  drawGrass(pen, canvas.width, canvas.height, 26000);
  // From here on the pen draws in metres, with north at the top
  pen.setTransform(PIXELS_PER_METRE, 0, 0, -PIXELS_PER_METRE, -west * PIXELS_PER_METRE, north * PIXELS_PER_METRE);
  pen.lineJoin = "round";
  pen.lineCap = "round";
  drawStreets(pen);
  drawSportsFields(pen);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(east - west, north - south),
    new THREE.MeshStandardMaterial({ map: createCanvasTexture(canvas), roughness: 1 }),
  );
  ground.position.set((west + east) / 2, STREET_LEVEL, -(south + north) / 2);

  const grass = createCanvas(512, 512);
  drawGrass(grass.pen, 512, 512, 700);
  const grassTexture = createCanvasTexture(grass.canvas);
  grassTexture.wrapS = THREE.RepeatWrapping;
  grassTexture.wrapT = THREE.RepeatWrapping;
  grassTexture.repeat.set(HORIZON_RADIUS / 23, HORIZON_RADIUS / 23);
  const meadow = new THREE.Mesh(
    new THREE.CircleGeometry(HORIZON_RADIUS, 48),
    new THREE.MeshStandardMaterial({ map: grassTexture, roughness: 1 }),
  );
  meadow.position.y = STREET_LEVEL - 0.6;

  for (const mesh of [ground, meadow]) {
    mesh.rotation.x = -Math.PI / 2;
    mesh.receiveShadow = true;
  }
  return [ground, meadow];
}

// --- Neighbours: plain blocks, so that A and B stay the most important ---

// Heights here are counted from the street
function addBlock(boxes: BoxList, [west, south, east, north]: Area, bottom: number, top: number, paint: Paint) {
  boxes.addOnPlan([west, east], [south, north], [STREET_LEVEL + bottom, STREET_LEVEL + top], paint);
}

function grow([west, south, east, north]: Area, distance: number): Area {
  return [west - distance, south - distance, east + distance, north + distance];
}

function addNeighbour(boxes: BoxList, neighbour: Neighbour, area: Area) {
  const { height, storeys, wall, hasRedCanopy, hasOrangePanels } = neighbour;
  const [west, south, east, north] = area;
  const storeyHeight = height / storeys;
  addBlock(boxes, area, 0, height, wall);
  addBlock(boxes, grow(area, 0.3), height, height + 0.5, matte(0xcfcfca));
  if (hasRedCanopy) addBlock(boxes, grow(area, 0.6), storeyHeight - 0.2, storeyHeight + 0.15, matte(0xb8463c));

  const getPane = (index: number) =>
    hasOrangePanels && index % 2 === 1 ? matte(0xcf6a2c) : PAINT.darkGlass;
  for (let storey = 0; storey < storeys; storey++) {
    const bottom = storey * storeyHeight + 1;
    const top = bottom + storeyHeight * 0.5;
    let index = 0;
    for (let x = west + 2; x < east - 1.5; x += 2.6) {
      addBlock(boxes, [x, south - 0.08, x + 1.5, north + 0.08], bottom, top, getPane(index++));
    }
    for (let y = south + 2; y < north - 1.5; y += 2.6) {
      addBlock(boxes, [west - 0.08, y, east + 0.08, y + 1.5], bottom, top, getPane(index++));
    }
  }
}

// White walls with wooden posts, a wide grey roof and a wooden minaret
function addMosque(boxes: BoxList, roofs: BoxList) {
  const [west, south, east, north] = MOSQUE;
  const middleX = (west + east) / 2;
  const middleY = (south + north) / 2;
  addBlock(boxes, MOSQUE, 0, 0.8, PAINT.pale);
  addBlock(boxes, [west + 1.5, south + 0.5, east - 1.5, north - 2.5], 0.8, 5, PAINT.white);
  for (let x = west + 0.4; x <= east; x += 2.24) {
    addBlock(boxes, [x - 0.15, north - 0.5, x + 0.15, north - 0.2], 0.8, 5, PAINT.timber);
  }
  addBlock(boxes, [middleX - 0.8, north - 2.55, middleX + 0.8, north - 2.4], 0.8, 3.2, PAINT.door);
  roofs.add(15, 3, 15, middleX, STREET_LEVEL + 6.5, -middleY, matte(0x7d868e));
  addBlock(boxes, [west - 1.4, south - 1.5, west + 1, south + 0.9], 0, 14, matte(0xa85a2a));
  roofs.add(3.4, 2.4, 3.4, west - 0.2, STREET_LEVEL + 15.2, -(south - 0.3), matte(0x6d767e));
}

// --- Fence, hoops, goals, cars, flags and lamps ---

function addPole(boxes: BoxList, x: number, y: number, height: number, paint: Paint, radius = 0.06) {
  addBlock(boxes, [x - radius, y - radius, x + radius, y + radius], 0, height, paint);
}

function addSportsEquipment(boxes: BoxList) {
  const [west, south, east, north] = BASKETBALL;
  for (let x = west; x <= east; x += 3.8) {
    for (const y of [south, north]) addPole(boxes, x, y, 4, PAINT.dark);
  }
  for (let y = south; y <= north; y += 4.4) {
    for (const x of [west, east]) addPole(boxes, x, y, 4, PAINT.dark);
  }
  for (const height of [0.2, 2, 4]) {
    for (const y of [south, north]) addBlock(boxes, [west, y - 0.03, east, y + 0.03], height - 0.04, height + 0.04, PAINT.dark);
    for (const x of [west, east]) addBlock(boxes, [x - 0.03, south, x + 0.03, north], height - 0.04, height + 0.04, PAINT.dark);
  }
  for (const y of [-59, -37]) {
    for (const [x, boardX] of [[19.5, 20.3], [48.5, 47.7]]) {
      addPole(boxes, x, y, 3.4, PAINT.steel, 0.1);
      addBlock(boxes, [boardX - 0.05, y - 0.9, boardX + 0.05, y + 0.9], 2.9, 4, PAINT.white);
    }
  }
  const goalX = (FOOTBALL[0] + FOOTBALL[2]) / 2;
  for (const y of [FOOTBALL[1] + 3, FOOTBALL[3] - 3]) {
    for (const side of [-3.6, 3.6]) addPole(boxes, goalX + side, y, 2.4, PAINT.white, 0.08);
    addBlock(boxes, [goalX - 3.6, y - 0.08, goalX + 3.6, y + 0.08], 2.32, 2.48, PAINT.white);
  }
}

function addCar(boxes: BoxList, [x, y]: Point, isFacingEast: boolean, paint: Paint) {
  const part = (halfWidth: number, halfLength: number, bottom: number, top: number, piece: Paint) => {
    const [halfX, halfY] = isFacingEast ? [halfLength, halfWidth] : [halfWidth, halfLength];
    addBlock(boxes, [x - halfX, y - halfY, x + halfX, y + halfY], bottom, top, piece);
  };
  part(0.92, 1.65, 0, 0.55, PAINT.dark); // the wheels
  part(0.9, 2.1, 0.3, 0.85, paint);
  part(0.78, 1.1, 0.85, 1.4, PAINT.darkGlass);
  part(0.74, 0.95, 1.4, 1.46, paint);
}

function addStreetObjects(boxes: BoxList) {
  let carCount = 0;
  const getNextColor = () => CAR_COLORS[carCount++ % CAR_COLORS.length];
  for (let x = PARKING[0] + 3.35; x < PARKING[2] - 1; x += 2.7) {
    for (const y of [53.5, 70.5]) {
      const isParked = scatter(x * 7 + y) > 0.3;
      if (isParked) addCar(boxes, [x, y], false, getNextColor());
    }
  }
  addCar(boxes, [-17.5, -1], false, getNextColor());
  addCar(boxes, [20, -5.2], true, getNextColor());

  for (let index = 0; index < 10; index++) {
    const x = -24 - index * 4.6;
    addPole(boxes, x, 32, 8, PAINT.steel);
    addBlock(boxes, [x, 31.97, x + 1.1, 32.03], 4.6, 7.8, FLAG_COLORS[index % FLAG_COLORS.length]);
  }
  const lamps: Point[] = [[-21, 19], [-44, 20], [-67, 21], [10, -12], [58, -24], [132, 8], [132, 40], [54.5, 80]];
  for (const [x, y] of lamps) {
    addPole(boxes, x, y, 7, PAINT.dark, 0.08);
    addBlock(boxes, [x - 0.7, y - 0.2, x + 0.7, y + 0.2], 7, 7.12, PAINT.steel);
  }
}

// --- Trees, only where there is free grass ---

function getDistanceToRoad([x, y]: Point, [startX, startY]: Point, [endX, endY]: Point): number {
  const lengthX = endX - startX;
  const lengthY = endY - startY;
  const share = ((x - startX) * lengthX + (y - startY) * lengthY) / (lengthX ** 2 + lengthY ** 2);
  const nearest = Math.max(0, Math.min(1, share));
  return Math.hypot(x - startX - nearest * lengthX, y - startY - nearest * lengthY);
}

function isFreeGrass([x, y]: Point, gap: number): boolean {
  const usedAreas = [
    PLAZA_AND_BUILDINGS, PARKING, BASKETBALL, FOOTBALL, MOSQUE,
    ...NEIGHBOURS.flatMap((neighbour) => neighbour.areas),
  ];
  const isInUsedArea = usedAreas.some((area) => {
    const [west, south, east, north] = grow(area, gap);
    return x > west && x < east && y > south && y < north;
  });
  if (isInUsedArea) return false;
  return [...ROADS, ...PATHS].every((road) =>
    road.every((point, index) => index === 0 || getDistanceToRoad([x, y], road[index - 1], point) >= gap + 3),
  );
}

function addTree(crowns: Crown[], trunks: BoxList, [x, y]: Point, size: number, color: number) {
  const z = -y;
  trunks.add(0.45 * size, 3 * size, 0.45 * size, x, STREET_LEVEL + 1.4 * size, z, matte(0x6d5a48));
  const parts = [
    { width: 5, shiftX: 0, shiftZ: 0, up: 4.6 },
    { width: 3.6, shiftX: 1.2, shiftZ: 0.7, up: 5.9 },
    { width: 3.2, shiftX: -1.3, shiftZ: -0.8, up: 5.4 },
  ];
  for (const { width, shiftX, shiftZ, up } of parts) {
    crowns.push({
      shape: "round", width: width * size, height: width * 0.92 * size,
      x: x + shiftX * size, y: STREET_LEVEL + up * size, z: z + shiftZ * size, color,
    });
  }
}

function addTrees(crowns: Crown[], trunks: BoxList) {
  for (let index = 0; index < TREE_ATTEMPTS; index++) {
    const point: Point = [-170 + scatter(index) * 390, -190 + scatter(index + 400) * 370];
    // Some squares of 30 by 30 metres stay empty, so the trees stand in groups
    const square = Math.floor(point[0] / 30) * 13 + Math.floor(point[1] / 30);
    if (scatter(square) < 0.4 || !isFreeGrass(point, 4)) continue;
    addTree(crowns, trunks, point, 0.8 + scatter(index + 800) * 0.6, TREE_COLORS[index % TREE_COLORS.length]);
  }
  addTree(crowns, trunks, [-44, 41], 2, 0x55803f);
  for (let index = 0; index < 6; index++) addTree(crowns, trunks, [-36 - index * 7, 16], 0.75, 0x5c3547);

  const fir = { shape: "round", width: 1.8, height: 5, y: STREET_LEVEL + 2.3, color: 0x476d40 } as const;
  for (const [x, y] of [[-3, 18.6], [-5, 19.6], [-3, 33.6], [-5, 32.8]]) crowns.push({ ...fir, x, z: -y });
}

export function createSurroundings(): THREE.Group {
  const boxes = new BoxList();
  const roofs = new BoxList();
  const trunks = new BoxList();
  const crowns: Crown[] = [];

  for (const neighbour of NEIGHBOURS) {
    for (const area of neighbour.areas) addNeighbour(boxes, neighbour, area);
  }
  addMosque(boxes, roofs);
  addSportsEquipment(boxes);
  addStreetObjects(boxes);
  addTrees(crowns, trunks);

  const pyramid = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4);
  return new THREE.Group().add(
    ...createGround(),
    ...boxes.toMeshes(),
    ...roofs.toMeshes(pyramid),
    ...trunks.toMeshes(new THREE.CylinderGeometry(0.35, 0.5, 1, 7)),
    createCrowns(crowns),
  );
}
