// What everything is made of: a colour and a surface. The textures are drawn here, not downloaded.
import * as THREE from "three";

export type Surface =
  | "matte" | "plaster" | "concrete" | "stone" | "tiles" | "cladding" | "glass" | "metal" | "clear";

export type Paint = { color: number; surface: Surface };

export const TEXTURED_SURFACES: Surface[] = ["plaster", "concrete", "stone", "tiles", "cladding"];

export function matte(color: number): Paint {
  return { color, surface: "matte" };
}

export const PAINT = {
  cream: { color: 0xf0dcab, surface: "plaster" },
  portal: { color: 0xb4b8bb, surface: "concrete" },
  base: { color: 0xa0a5a9, surface: "concrete" },
  column: { color: 0xf3f1ea, surface: "stone" },
  roof: { color: 0xd6d3cb, surface: "tiles" },
  charcoal: { color: 0x2f353b, surface: "cladding" },
  glass: { color: 0x7f9db8, surface: "glass" },
  darkGlass: { color: 0x3f5f80, surface: "glass" },
  frame: { color: 0x39434d, surface: "metal" },
  steel: { color: 0x9aa1a7, surface: "metal" },
  dark: { color: 0x23282e, surface: "metal" },
  clear: { color: 0xffffff, surface: "clear" },
  stripe: matte(0xb9583a),
  orange: matte(0xd9622b),
  yellow: matte(0xf0cf2e),
  blind: matte(0xdedfda),
  white: matte(0xfaf8f2),
  pale: matte(0xf0eee8),
  slab: matte(0xd9dadb),
  cutWall: matte(0x2b3a4a),
  timber: matte(0xb8743a),
  door: matte(0x4a2a1c),
  leaf: matte(0x4b7f43),
  pot: matte(0x2c2623),
} satisfies Record<string, Paint>;

// --- Textures ---

type Pen = CanvasRenderingContext2D;

function createTexture(size: number, metres: number, draw: (pen: Pen, size: number) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  if (!pen) throw new Error("This browser can't draw on a canvas.");
  draw(pen, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 16;
  texture.repeat.set(1 / metres, 1 / metres);
  return texture;
}

function fill(pen: Pen, size: number, color: string) {
  pen.fillStyle = color;
  pen.fillRect(0, 0, size, size);
}

// Thousands of tiny light and dark dots, like the grain of plaster
function addGrain(pen: Pen, size: number, count: number, darkness: number, lightness: number) {
  for (let index = 0; index < count; index++) {
    const isDark = Math.random() > 0.5;
    const strength = Math.random() * (isDark ? darkness : lightness);
    pen.fillStyle = `rgb(${isDark ? "0 0 0" : "255 255 255"} / ${strength})`;
    const dot = Math.random() * 3.5;
    pen.fillRect(Math.random() * size, Math.random() * size, dot, dot);
  }
}

// Large soft spots. Each one is drawn on both sides of an edge, so the texture repeats without a seam.
function addPatches(pen: Pen, size: number, count: number, color: string, strength: number, radius: number) {
  for (let index = 0; index < count; index++) {
    const centerX = Math.random() * size;
    const centerY = Math.random() * size;
    for (const shiftX of [-size, 0, size]) {
      for (const shiftY of [-size, 0, size]) {
        const x = centerX + shiftX;
        const y = centerY + shiftY;
        const spot = pen.createRadialGradient(x, y, 0, x, y, radius);
        spot.addColorStop(0, `rgb(${color} / ${strength})`);
        spot.addColorStop(1, `rgb(${color} / 0)`);
        pen.fillStyle = spot;
        pen.fillRect(x - radius, y - radius, radius * 2, radius * 2);
      }
    }
  }
}

const plaster = createTexture(1024, 6, (pen, size) => {
  fill(pen, size, "#f4f4f4");
  addPatches(pen, size, 20, "90 70 40", 0.018, 200);
  addPatches(pen, size, 14, "255 255 255", 0.12, 150);
  addGrain(pen, size, 40000, 0.1, 0.25);
});

const concrete = createTexture(1024, 4, (pen, size) => {
  fill(pen, size, "#e6e6e6");
  addPatches(pen, size, 22, "40 45 50", 0.05, 170);
  addPatches(pen, size, 16, "255 255 255", 0.16, 70);
  addGrain(pen, size, 60000, 0.26, 0.4);
});

const stone = createTexture(512, 1.1, (pen, size) => {
  fill(pen, size, "#f6f6f6");
  addPatches(pen, size, 8, "90 80 60", 0.08, 120);
  addGrain(pen, size, 9000, 0.12, 0.3);
  pen.fillStyle = "#a9a7a0"; // the joints between two blocks
  pen.fillRect(0, 0, size, 7);
  pen.fillRect(0, size / 2, size, 7);
});

// Four by four tiles, for the terraces and the two kinds of floor inside
function drawTiles(pen: Pen, size: number, colors: [string, string], joint: string) {
  fill(pen, size, joint);
  const tile = size / 4;
  for (let row = 0; row < 4; row++) {
    for (let column = 0; column < 4; column++) {
      pen.fillStyle = colors[(row + column) % 2];
      pen.fillRect(column * tile, row * tile, tile - 2, tile - 2);
    }
  }
}

const terraceTiles = createTexture(512, 2, (pen, size) => {
  drawTiles(pen, size, ["#f0efea", "#a5a5a3"], "#8f8f8c");
  addGrain(pen, size, 20000, 0.3, 0.3);
});

const granite = createTexture(512, 4, (pen, size) => {
  drawTiles(pen, size, ["#d2d3d3", "#d2d3d3"], "#b9bbbc");
  addGrain(pen, size, 12000, 0.22, 0.4);
});

const creamTiles = createTexture(256, 2, (pen, size) => {
  drawTiles(pen, size, ["#e9e3d5", "#e9e3d5"], "#cfc7b6");
});

const cladding = createTexture(256, 1, (pen, size) => {
  fill(pen, size, "#ececec");
  pen.fillStyle = "#555555";
  pen.fillRect(0, 0, 5, size);
  pen.fillRect(size / 2, 0, 5, size);
});

// --- Materials ---

type MaterialOptions = THREE.MeshStandardMaterialParameters;

// Textured surfaces are also slightly bumpy, so the light catches the grain
function createTextured(map: THREE.Texture, bumpScale: number, options: MaterialOptions) {
  return new THREE.MeshStandardMaterial({
    map,
    bumpMap: map,
    bumpScale,
    vertexColors: true,
    ...options,
  });
}

const WINDOW_LIGHT = 0xffa53d;

export const materials: Record<Surface, THREE.MeshStandardMaterial> = {
  matte: new THREE.MeshStandardMaterial({ roughness: 0.85 }),
  plaster: createTextured(plaster, 1.2, { roughness: 0.93 }),
  concrete: createTextured(concrete, 1, { roughness: 0.96 }),
  stone: createTextured(stone, 2, { roughness: 0.75 }),
  tiles: createTextured(terraceTiles, 0, { roughness: 0.9 }),
  cladding: createTextured(cladding, 2, { roughness: 0.5, metalness: 0.35 }),
  glass: new THREE.MeshStandardMaterial({
    roughness: 0.08,
    metalness: 0.75,
    envMapIntensity: 1.9,
    emissive: WINDOW_LIGHT,
    emissiveIntensity: 0,
  }),
  metal: new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.55 }),
  clear: new THREE.MeshStandardMaterial({
    color: 0xb5dcea,
    transparent: true,
    opacity: 0.32,
    roughness: 0.05,
    metalness: 0.2,
    depthWrite: false,
  }),
};

export const floorMaterials = {
  granite: new THREE.MeshStandardMaterial({ map: granite, roughness: 0.32 }),
  creamTiles: new THREE.MeshStandardMaterial({ map: creamTiles, roughness: 0.6 }),
};
