// Trees and small firs. Each crown is a plain shape covered with hundreds of small leaves.
import * as THREE from "three";
import { matte } from "./materials";
import { BoxList, scatter } from "./shapes";

export type Crown = {
  shape: "round" | "cone";
  width: number;
  height: number;
  x: number;
  y: number; // the middle of the crown
  z: number;
  color: number;
};

const LEAVES: Record<Crown["shape"], number> = { round: 130, cone: 110 };
const LEAF_SIZE = 0.17; // compared with the width of the crown

function createCores(crowns: Crown[]): THREE.Mesh[] {
  const roundCores = new BoxList();
  const coneCores = new BoxList();
  for (const { shape, width, height, x, y, z, color } of crowns) {
    const darker = matte(new THREE.Color(color).multiplyScalar(0.6).getHex());
    (shape === "cone" ? coneCores : roundCores).add(width, height, width, x, y, z, darker);
  }
  return [
    ...roundCores.toMeshes(new THREE.IcosahedronGeometry(0.5, 1)),
    ...coneCores.toMeshes(new THREE.ConeGeometry(0.5, 1, 10)),
  ];
}

export function createCrowns(crowns: Crown[]): THREE.Group {
  const leafCount = crowns.reduce((total, crown) => total + LEAVES[crown.shape], 0);
  const leaves = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.5),
    new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }),
    leafCount,
  );
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const size = new THREE.Vector3();
  const color = new THREE.Color();
  let index = 0;

  for (const crown of crowns) {
    for (let leaf = 0; leaf < LEAVES[crown.shape]; leaf++) {
      const seed = index * 3;
      const angle = scatter(seed) * Math.PI * 2;
      const height = scatter(seed + 1) * 2 - 1; // -1 is the bottom of the crown, 1 the top
      const radius =
        crown.shape === "cone"
          ? ((1 - height) / 2) * 0.5
          : Math.sqrt(1 - height * height) * 0.5 * (0.85 + scatter(seed + 2) * 0.25);
      position.set(
        crown.x + Math.cos(angle) * radius * crown.width,
        crown.y + (height / 2) * crown.height,
        crown.z + Math.sin(angle) * radius * crown.width,
      );
      rotation.setFromEuler(new THREE.Euler(angle, angle * 2, angle * 3));
      size.setScalar(LEAF_SIZE * crown.width * (0.6 + scatter(seed + 0.5) * 0.7));
      leaves.setMatrixAt(index, matrix.compose(position, rotation, size));
      const brightness = 0.85 + scatter(seed + 1.5) * 0.5 + height * 0.15;
      leaves.setColorAt(index, color.set(crown.color).multiplyScalar(brightness));
      index++;
    }
  }
  leaves.receiveShadow = true; // the plain shape inside already casts the shadow
  return new THREE.Group().add(...createCores(crowns), leaves);
}
