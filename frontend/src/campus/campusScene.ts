// Draws the campus and moves the camera. It knows nothing about React: CampusMap tells it what to
// show, and it reports clicks back.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import type { Theme } from "../hooks/useTheme";
import type { RoomStatus } from "../types";
import { createBuilding } from "./building";
import type { RoomTile } from "./building";
import type { BuildingCode } from "./campusData";
import { createDaylight } from "./daylight";
import { FLOOR_HEIGHT } from "./floorPlan";
import { createPlaza } from "./plaza";
import { createSurroundings } from "./surroundings";

export type CampusView = { building: BuildingCode; floor: number } | null; // null = the whole campus

export type CampusScene = {
  showView: (view: CampusView) => void;
  showStatuses: (statuses: Map<string, RoomStatus>, selectedRoomId: string | null) => void;
  setTheme: (theme: Theme) => Promise<void>;
  zoom: (direction: "in" | "out") => void;
  updateLabels: () => void;
  dispose: () => void;
};

type PlacedLabel = { label: HTMLElement; x: number; y: number; width: number; height: number };

type CampusSceneOptions = {
  container: HTMLElement;
  labelLayer: HTMLElement; // its children with a data-anchor are placed above their room or building
  onBuildingClick: (building: BuildingCode) => void;
  onRoomClick: (roomId: string) => void;
};

// Where the buildings stand: B looks west, towards the plaza
const BUILDING_PLACES: Record<BuildingCode, { position: THREE.Vector3; turn: number }> = {
  A: { position: new THREE.Vector3(26.5, 0, -75.5), turn: 0 },
  B: { position: new THREE.Vector3(98, 0, -25), turn: -Math.PI / 2 },
};
const BUILDING_LABEL_HEIGHT = 23;
const ROOM_LABEL_HEIGHT = 1.8;
const FLOOR_VIEW_SHIFT = 2; // metres towards the front, so the front rooms fit in the picture
const FLIGHT_MS = 900;
const CLICK_DISTANCE = 5; // pixels; a longer move is a drag
const LABEL_GAP = 2; // pixels
// Where a label may go, counted in its own height: on its room, above it or below it
const LABEL_SHIFTS = [0, -1, 1];
const REST_MS = 180;
const ZOOM_STEP = 0.8;
const TILE_TINT = 0.8;
const UP = new THREE.Vector3(0, 1, 0);

function isOverlapping(a: PlacedLabel, b: PlacedLabel): boolean {
  return (
    Math.abs(a.x - b.x) < (a.width + b.width) / 2 + LABEL_GAP &&
    Math.abs(a.y - b.y) < (a.height + b.height) / 2 + LABEL_GAP
  );
}

function getStatusColor(status: RoomStatus): THREE.Color {
  const token = getComputedStyle(document.documentElement).getPropertyValue(`--status-${status}`);
  return new THREE.Color(token.trim());
}

export async function createCampusScene({
  container,
  labelLayer,
  onBuildingClick,
  onRoomClick,
}: CampusSceneOptions): Promise<CampusScene> {
  await document.fonts.load("700 100px Archivo"); // the signs on the buildings use this font

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; // shadows are only drawn again after a change
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true"); // the labels and the room list say the same in text
  container.prepend(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 2, 3200);
  camera.position.set(-90, 95, 120);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(56, 0, -42);
  controls.enableDamping = true;
  controls.maxPolarAngle = 1.5;
  controls.minDistance = 14;
  controls.maxDistance = 330;
  controls.enableZoom = false; // scrolling moves the page until the map is clicked
  canvas.style.touchAction = "pan-y"; // the same on phones: swiping up and down scrolls the page

  const applyTheme = createDaylight(scene);
  const plaza = createPlaza();
  scene.add(plaza, createSurroundings());
  const buildings = {
    A: createBuilding("A"),
    B: createBuilding("B"),
  };
  // Simple invisible boxes around the buildings, which are much faster to click than every window
  const clickBoxes = (["A", "B"] as const).map((code) => {
    const { position, turn } = BUILDING_PLACES[code];
    buildings[code].root.position.copy(position);
    buildings[code].root.rotation.y = turn;
    buildings[code].showWhole();
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(54, 17, 52).translate(0, 8, 0),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    box.position.copy(position);
    box.rotation.y = turn;
    box.name = code;
    scene.add(buildings[code].root, box);
    return box;
  });

  let currentView: CampusView = null;
  let tiles = new Map<string, RoomTile>();
  let lastChange = 0;
  let needsQuickPicture = true;
  let needsDetailedPicture = true;

  function requestPicture() {
    needsQuickPicture = true;
    needsDetailedPicture = true;
    lastChange = performance.now();
  }

  // --- Camera ---

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let flight: { start: number; from: THREE.Vector3[]; to: THREE.Vector3[] } | null = null;

  function flyTo(position: THREE.Vector3, target: THREE.Vector3) {
    if (prefersReducedMotion.matches) {
      flight = null;
      camera.position.copy(position);
      controls.target.copy(target);
      requestPicture();
      return;
    }
    flight = {
      start: performance.now(),
      from: [camera.position.clone(), controls.target.clone()],
      to: [position, target],
    };
  }

  function moveCamera(now: number) {
    if (!flight) return;
    const progress = Math.min(1, Math.max(0, (now - flight.start) / FLIGHT_MS));
    const eased = 1 - (1 - progress) ** 3;
    camera.position.lerpVectors(flight.from[0], flight.to[0], eased);
    controls.target.lerpVectors(flight.from[1], flight.to[1], eased);
    if (progress === 1) flight = null;
    requestPicture();
  }

  function frameView() {
    // Narrow screens need more distance to show the full width
    const widthNeeded = currentView ? 1.15 : 1.5;
    const stepBack = Math.max(1, widthNeeded / camera.aspect);
    if (!currentView) {
      flyTo(
        new THREE.Vector3(60 - 80 * stepBack, 36 * stepBack, -42 + 88 * stepBack),
        new THREE.Vector3(60, 8, -46),
      );
      return;
    }
    const { position, turn } = BUILDING_PLACES[currentView.building];
    const target = new THREE.Vector3(0, currentView.floor * FLOOR_HEIGHT, FLOOR_VIEW_SHIFT)
      .applyAxisAngle(UP, turn)
      .add(position);
    const offset = new THREE.Vector3(0, 66 * stepBack, 40 * stepBack).applyAxisAngle(UP, turn);
    flyTo(target.clone().add(offset), target);
  }

  // --- Labels ---

  function getAnchor(name: string): THREE.Vector3 | null {
    if (name === "A" || name === "B") {
      return BUILDING_PLACES[name].position.clone().setY(BUILDING_LABEL_HEIGHT);
    }
    const tile = tiles.get(name);
    if (!tile) return null;
    const anchor = tile.getWorldPosition(new THREE.Vector3());
    anchor.y += ROOM_LABEL_HEIGHT;
    return anchor;
  }

  // Labels come in order of importance. One that would cover an earlier label moves up or down,
  // and is hidden when there is no space there either. They are placed without the room names first,
  // so a long name never pushes another room off the map.
  function placeLabels() {
    const labels = [...labelLayer.querySelectorAll<HTMLElement>("[data-anchor]")];
    for (const label of labels) label.dataset.compact = "true";

    const placed: PlacedLabel[] = [];
    for (const label of labels) {
      const anchor = getAnchor(label.dataset.anchor ?? "");
      if (!anchor) {
        label.style.visibility = "hidden";
        continue;
      }
      anchor.project(camera);
      const roomX = ((anchor.x + 1) / 2) * container.clientWidth;
      const roomY = ((1 - anchor.y) / 2) * container.clientHeight;
      const { offsetWidth: width, offsetHeight: height } = label;
      const isInPicture =
        roomX > 0 && roomX < container.clientWidth && roomY > 0 && roomY < container.clientHeight;
      // The whole label stays inside the picture, also when its room is at the edge
      const x = THREE.MathUtils.clamp(roomX, width / 2, container.clientWidth - width / 2);
      const isFree = (y: number) =>
        !placed.some((other) => isOverlapping(other, { label, x, y, width, height }));
      const heights = LABEL_SHIFTS.map((shift) =>
        THREE.MathUtils.clamp(
          roomY + shift * (height + LABEL_GAP),
          height / 2,
          container.clientHeight - height / 2,
        ),
      );
      const freeY = heights.find(isFree);
      const y = freeY ?? heights[0];
      const isVisible = anchor.z < 1 && isInPicture && freeY !== undefined;
      label.style.visibility = isVisible ? "visible" : "hidden";
      label.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px)`;
      if (isVisible) placed.push({ label, x, y, width, height });
    }
    showNames(placed);
  }

  // Adds the room name to every label that has space for it
  function showNames(placed: PlacedLabel[]) {
    for (const { label } of placed) delete label.dataset.compact;
    // All sizes are read together, because reading between changes makes the browser measure again
    const withNames = placed.map((spot) => ({
      ...spot,
      width: spot.label.offsetWidth,
      height: spot.label.offsetHeight,
    }));
    withNames.forEach((spot, index) => {
      const isInPicture =
        spot.x >= spot.width / 2 &&
        spot.x <= container.clientWidth - spot.width / 2 &&
        spot.y >= spot.height / 2 &&
        spot.y <= container.clientHeight - spot.height / 2;
      const isFree = !placed.some((other) => other.label !== spot.label && isOverlapping(other, spot));
      if (isInPicture && isFree) placed[index] = spot;
      else spot.label.dataset.compact = "true";
    });
  }

  // --- Drawing ---

  // The detailed picture has soft shadows in the corners. It is too slow for every frame, so it is
  // only drawn when the camera rests, and not on phones.
  const canDrawDetails = !window.matchMedia("(pointer: coarse)").matches;
  const composer = new EffectComposer(
    renderer,
    new THREE.WebGLRenderTarget(1, 1, { samples: 4, type: THREE.HalfFloatType }),
  );
  const cornerShadows = new GTAOPass(scene, camera);
  cornerShadows.updateGtaoMaterial({ radius: 1.1, distanceExponent: 1.2, thickness: 1.2, scale: 1.25, samples: 16 });
  cornerShadows.blendIntensity = 0.95;
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(cornerShadows);
  composer.addPass(new OutputPass());

  function drawFrame(now: number) {
    moveCamera(now);
    controls.update();
    if (needsQuickPicture) {
      needsQuickPicture = false;
      renderer.render(scene, camera);
      placeLabels();
    } else if (canDrawDetails && needsDetailedPicture && now - lastChange > REST_MS) {
      needsDetailedPicture = false;
      composer.render();
    }
  }

  function resize() {
    const { clientWidth, clientHeight } = container;
    if (clientWidth === 0 || clientHeight === 0) return;
    renderer.setSize(clientWidth, clientHeight);
    composer.setSize(clientWidth, clientHeight);
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
    frameView();
    requestPicture();
  }

  // --- Clicking ---

  const raycaster = new THREE.Raycaster();
  let pressedAt: { x: number; y: number } | null = null;

  // The name of the room or building under the mouse
  function findNameAt(event: PointerEvent): string | null {
    const bounds = canvas.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
      1 - ((event.clientY - bounds.top) / bounds.height) * 2,
    );
    raycaster.setFromCamera(pointer, camera);
    const targets = currentView ? [...tiles.values()] : clickBoxes;
    return raycaster.intersectObjects(targets, false)[0]?.object.name ?? null;
  }

  function handlePointerDown(event: PointerEvent) {
    pressedAt = { x: event.clientX, y: event.clientY };
    controls.enableZoom = true;
    flight = null;
  }

  function handlePointerUp(event: PointerEvent) {
    if (!pressedAt) return;
    const distance = Math.hypot(event.clientX - pressedAt.x, event.clientY - pressedAt.y);
    pressedAt = null;
    if (distance > CLICK_DISTANCE) return;
    const name = findNameAt(event);
    if (!name) return;
    if (name === "A" || name === "B") onBuildingClick(name);
    else onRoomClick(name);
  }

  function handlePointerMove(event: PointerEvent) {
    if (event.buttons === 0) canvas.style.cursor = findNameAt(event) ? "pointer" : "grab";
  }

  function handlePointerLeave() {
    controls.enableZoom = false;
  }

  canvas.addEventListener("pointerdown", handlePointerDown);
  canvas.addEventListener("pointerup", handlePointerUp);
  canvas.addEventListener("pointermove", handlePointerMove);
  canvas.addEventListener("pointerleave", handlePointerLeave);
  controls.addEventListener("change", requestPicture);
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  resize();
  renderer.shadowMap.needsUpdate = true;
  renderer.setAnimationLoop(drawFrame);

  return {
    showView(view) {
      currentView = view;
      tiles = new Map();
      for (const code of ["A", "B"] as const) {
        if (view?.building === code) tiles = buildings[code].showFloor(view.floor);
        else buildings[code].showWhole();
      }
      plaza.visible = view?.floor !== -1; // the lower level lies under the plaza
      renderer.shadowMap.needsUpdate = true;
      frameView();
      requestPicture();
    },

    showStatuses(statuses, selectedRoomId) {
      for (const [roomId, tile] of tiles) {
        const status = statuses.get(roomId);
        const isSelected = roomId === selectedRoomId;
        tile.material.color.set(0xe3dfd6); // rooms that can't be booked stay plain
        if (status) tile.material.color.lerp(getStatusColor(status), TILE_TINT);
        tile.material.emissive.set(isSelected ? 0x1f4fd8 : 0x000000);
        tile.material.emissiveIntensity = 0.5;
      }
      requestPicture();
    },

    async setTheme(theme) {
      await applyTheme(theme);
      renderer.shadowMap.needsUpdate = true;
      requestPicture();
    },

    zoom(direction) {
      const factor = direction === "in" ? ZOOM_STEP : 1 / ZOOM_STEP;
      const offset = camera.position.clone().sub(controls.target).multiplyScalar(factor);
      offset.clampLength(controls.minDistance, controls.maxDistance);
      flyTo(controls.target.clone().add(offset), controls.target.clone());
    },

    updateLabels: placeLabels,

    dispose() {
      renderer.setAnimationLoop(null);
      resizeObserver.disconnect();
      controls.dispose();
      composer.dispose();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) object.geometry.dispose();
      });
      renderer.dispose();
      renderer.forceContextLoss(); // gives the memory of the graphics card back at once
      canvas.remove();
    },
  };
}
