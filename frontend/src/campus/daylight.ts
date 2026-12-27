// The sky and the sun. The dark theme shows the campus in the evening, with the lights on.
import * as THREE from "three";
import type { Theme } from "../hooks/useTheme";
import { materials } from "./materials";

type Daylight = {
  skyUrl: string;
  sunColor: number;
  sunStrength: number;
  sunDirection: THREE.Vector3;
  skyStrength: number;
  hazeColor: number;
  windowLight: number;
};

const DAYLIGHT: Record<Theme, Daylight> = {
  light: {
    skyUrl: "/campus/sky-day.jpg",
    sunColor: 0xfff4e2,
    sunStrength: 3,
    sunDirection: new THREE.Vector3(0.24, 0.84, 0.48),
    skyStrength: 0.62,
    hazeColor: 0xb9cbd6,
    windowLight: 0,
  },
  dark: {
    skyUrl: "/campus/sky-evening.jpg",
    sunColor: 0xffb98a,
    sunStrength: 1.1,
    sunDirection: new THREE.Vector3(-0.62, 0.42, 0.5),
    skyStrength: 0.6,
    hazeColor: 0x6b5a66,
    windowLight: 0.9,
  },
};

const CAMPUS_CENTER = new THREE.Vector3(58, 0, -48);
const SUN_DISTANCE = 170;
const SHADOW_REACH = 88;
const SHADOW_MAP_SIZE = 4096;

export function createDaylight(scene: THREE.Scene) {
  const sun = new THREE.DirectionalLight();
  sun.target.position.copy(CAMPUS_CENTER);
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
  sun.shadow.normalBias = 0.2;
  sun.shadow.bias = -0.0003;
  sun.shadow.camera.left = -SHADOW_REACH;
  sun.shadow.camera.right = SHADOW_REACH;
  sun.shadow.camera.top = SHADOW_REACH;
  sun.shadow.camera.bottom = -SHADOW_REACH;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 340;
  const skyLight = new THREE.HemisphereLight(0xeaf3ff, 0xb5aa90);
  const haze = new THREE.Fog(0xffffff, 700, 5200);
  scene.fog = haze;
  scene.add(sun, sun.target, skyLight);

  const loader = new THREE.TextureLoader();
  let currentTheme: Theme | null = null;

  return async function setTheme(theme: Theme) {
    currentTheme = theme;
    const daylight = DAYLIGHT[theme];
    const sky = await loader.loadAsync(daylight.skyUrl);
    if (currentTheme !== theme) return; // the theme was switched again while the sky was loading
    sky.mapping = THREE.EquirectangularReflectionMapping;
    sky.colorSpace = THREE.SRGBColorSpace;
    scene.background = sky;
    scene.environment = sky; // the sky also lights the campus and shows in the windows
    scene.environmentIntensity = daylight.skyStrength;
    haze.color.set(daylight.hazeColor);
    sun.color.set(daylight.sunColor);
    sun.intensity = daylight.sunStrength;
    sun.position.copy(CAMPUS_CENTER).addScaledVector(daylight.sunDirection, SUN_DISTANCE);
    skyLight.intensity = theme === "light" ? 1.1 : 0.8;
    materials.glass.emissiveIntensity = daylight.windowLight;
  };
}
