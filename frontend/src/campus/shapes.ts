// Small tools that every part of the 3D campus uses. All sizes are in metres.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { materials, TEXTURED_SURFACES } from "./materials";
import type { Paint, Surface } from "./materials";

type Box = {
  width: number;
  height: number;
  depth: number;
  x: number;
  y: number;
  z: number;
  paint: Paint;
};

// Gives the same "random" number from 0 to 1 for the same seed, so the campus always looks the same
export function scatter(seed: number): number {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

// Collects boxes and draws all boxes with the same surface in one go, which keeps the map fast
export class BoxList {
  private boxes: Box[] = [];

  // x, y and z are the middle of the box
  add(width: number, height: number, depth: number, x: number, y: number, z: number, paint: Paint) {
    this.boxes.push({ width, height, depth, x, y, z, paint });
  }

  // The same, from edge to edge
  addBetween(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, paint: Paint) {
    this.add(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, paint);
  }

  // For the site plan, which is measured like a map: `north` points up on the map and is -z in 3D
  addOnPlan(
    [west, east]: [number, number],
    [south, north]: [number, number],
    [bottom, top]: [number, number],
    paint: Paint,
  ) {
    this.addBetween(west, east, bottom, top, -north, -south, paint);
  }

  toMeshes(shape?: THREE.BufferGeometry): THREE.Mesh[] {
    const boxesBySurface = new Map<Surface, Box[]>();
    for (const box of this.boxes) {
      const { surface } = box.paint;
      const sameSurface = boxesBySurface.get(surface);
      if (sameSurface) sameSurface.push(box);
      else boxesBySurface.set(surface, [box]);
    }
    return [...boxesBySurface].map(([surface, boxes]) => {
      const mesh = TEXTURED_SURFACES.includes(surface)
        ? new THREE.Mesh(mergeBoxes(boxes), materials[surface])
        : createInstances(boxes, materials[surface], shape ?? new THREE.BoxGeometry());
      mesh.castShadow = surface !== "clear";
      mesh.receiveShadow = true;
      return mesh;
    });
  }
}

function createInstances(boxes: Box[], material: THREE.Material, shape: THREE.BufferGeometry) {
  const mesh = new THREE.InstancedMesh(shape, material, boxes.length);
  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();
  boxes.forEach((box, index) => {
    matrix.makeScale(box.width, box.height, box.depth).setPosition(box.x, box.y, box.z);
    mesh.setMatrixAt(index, matrix);
    mesh.setColorAt(index, color.set(box.paint.color));
  });
  return mesh;
}

// Joins boxes into one shape. The texture is placed by position, so plaster has the same grain on
// a long wall and on a narrow one.
function mergeBoxes(boxes: Box[]): THREE.BufferGeometry {
  const color = new THREE.Color();
  const geometries = boxes.map((box) => {
    const geometry = new THREE.BoxGeometry(box.width, box.height, box.depth);
    geometry.translate(box.x, box.y, box.z);
    const { position, normal, uv } = geometry.attributes;
    const colors: number[] = [];
    color.set(box.paint.color);
    for (let corner = 0; corner < position.count; corner++) {
      const facesSide = Math.abs(normal.getX(corner)) > 0.5;
      const facesUp = Math.abs(normal.getY(corner)) > 0.5;
      const across = facesSide ? position.getZ(corner) : position.getX(corner);
      const along = facesUp ? position.getZ(corner) : position.getY(corner);
      uv.setXY(corner, across, along);
      colors.push(color.r, color.g, color.b);
    }
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    return geometry;
  });
  return mergeGeometries(geometries);
}

export function createCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext("2d");
  if (!pen) throw new Error("This browser can't draw on a canvas.");
  return { canvas, pen };
}

export function createCanvasTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 16;
  return texture;
}

// Words on a wall, such as the name of the university
export function createSign(text: string, width: number, height: number, color: string): THREE.Mesh {
  const { canvas, pen } = createCanvas(Math.round((128 * width) / height), 128);
  pen.fillStyle = color;
  pen.font = "700 100px Archivo, sans-serif";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillText(text, canvas.width / 2, 70, canvas.width);
  return new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: createCanvasTexture(canvas), transparent: true }),
  );
}
