// Astra cartoon asset pack (procedural canvas art, integrated 2026-12-21).
// All textures are local WebP files inlined by the single-file build.
import * as THREE from 'three';
import type {MapId} from './constants';
import funnelUrl from './assets/astra/webp/funnel.webp';
import skyCityUrl from './assets/astra/webp/sky-city.webp';
import skyFarmUrl from './assets/astra/webp/sky-farm.webp';
import skyIslandUrl from './assets/astra/webp/sky-island.webp';
import skyDesertUrl from './assets/astra/webp/sky-desert.webp';
import skySnowUrl from './assets/astra/webp/sky-snow.webp';
import groundGrassUrl from './assets/astra/webp/ground-grass.webp';
import groundSandUrl from './assets/astra/webp/ground-sand.webp';
import groundSnowUrl from './assets/astra/webp/ground-snow.webp';
import groundRoadUrl from './assets/astra/webp/ground-road.webp';
import groundIslandUrl from './assets/astra/webp/ground-island.webp';
import housesUrl from './assets/astra/webp/houses.webp';
import propsUrl from './assets/astra/webp/props.webp';
import dustRingUrl from './assets/astra/webp/dust-ring.webp';
import goldenAuraUrl from './assets/astra/webp/golden-aura.webp';
import vehicleUrl from './assets/astra/webp/vehicle.webp';

export const ASTRA_VEHICLE_URL = vehicleUrl;

const loader = new THREE.TextureLoader();

function tex(url: string, repeat = false): THREE.Texture {
  const t = loader.load(url);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
  }
  return t;
}

let funnelTex: THREE.Texture | null = null;
export function getFunnelTexture(): THREE.Texture {
  if (!funnelTex) funnelTex = tex(funnelUrl);
  return funnelTex;
}

let dustTex: THREE.Texture | null = null;
export function getDustRingTexture(): THREE.Texture {
  if (!dustTex) dustTex = tex(dustRingUrl);
  return dustTex;
}

let auraTex: THREE.Texture | null = null;
export function getGoldenAuraTexture(): THREE.Texture {
  if (!auraTex) auraTex = tex(goldenAuraUrl);
  return auraTex;
}

const SKY_URLS: Record<MapId, string> = {
  city: skyCityUrl,
  farm: skyFarmUrl,
  island: skyIslandUrl,
  desert: skyDesertUrl,
  snow: skySnowUrl,
};

const skyCache = new Map<MapId, THREE.Texture>();
export function getSkyTexture(mapId: MapId): THREE.Texture {
  let t = skyCache.get(mapId);
  if (!t) {
    t = tex(SKY_URLS[mapId]);
    // Mirror-wrap horizontally so the painted horizon wraps the dome seamlessly.
    t.wrapS = THREE.MirroredRepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.repeat.set(2, 1);
    // Raise the painted horizon scenery to eye level on the dome.
    t.offset.set(0, -0.3);
    skyCache.set(mapId, t);
  }
  return t;
}

// Ground tile images for canvas ground painting (preloaded at module import).
const GROUND_URLS: Record<string, string> = {
  grass: groundGrassUrl,
  sand: groundSandUrl,
  snow: groundSnowUrl,
  road: groundRoadUrl,
  island: groundIslandUrl,
};

const groundImages = new Map<string, HTMLImageElement>();
for (const [key, url] of Object.entries(GROUND_URLS)) {
  const img = new Image();
  img.src = url;
  groundImages.set(key, img);
}

/** Returns the tile image if decoded and ready to draw, else null. */
export function getGroundTileImage(key: string): HTMLImageElement | null {
  const img = groundImages.get(key);
  if (img && img.complete && img.naturalWidth > 0) return img;
  return null;
}

/** Tiles a ground image across the 512-space ground canvas (tile = 128 units). */
export function drawGroundTileBase(ctx: CanvasRenderingContext2D, key: string): boolean {
  const img = getGroundTileImage(key);
  if (!img) return false;
  const tile = 128;
  for (let y = 0; y < 512; y += tile) {
    for (let x = 0; x < 512; x += tile) {
      ctx.drawImage(img, x, y, tile, tile);
    }
  }
  return true;
}

// Houses sheet: 6 cells in a row. Props sheet: 4 x 2 grid.
let housesTex: THREE.Texture | null = null;
export function getHouseCellTexture(index: number): THREE.Texture {
  if (!housesTex) housesTex = tex(housesUrl);
  const t = housesTex.clone();
  t.repeat.set(1 / 6, 1);
  t.offset.set(index / 6, 0);
  t.needsUpdate = true;
  return t;
}

let propsTex: THREE.Texture | null = null;
export function getPropCellTexture(index: number): THREE.Texture {
  if (!propsTex) propsTex = tex(propsUrl);
  const t = propsTex.clone();
  const col = index % 4;
  const row = Math.floor(index / 4);
  t.repeat.set(1 / 4, 1 / 2);
  t.offset.set(col / 4, 1 - (row + 1) / 2);
  t.needsUpdate = true;
  return t;
}

// Prop cell indices in the Astra props sheet.
export const PROP_CELL = {
  crate: 0,
  chair: 1,
  sign: 2,
  bike: 3,
  tree: 4,
  rock: 5,
  bin: 6,
  umbrella: 7,
} as const;
