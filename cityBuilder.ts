// tslint:disable
/* eslint-disable */
import * as THREE from 'three';
import {MAP_BY_ID, type MapId} from './constants';
import {
  drawGroundTileBase,
  getGroundTileImage,
  getHouseCellTexture,
  getPropCellTexture,
  PROP_CELL,
} from './astraAssets';
import {createSeededRandom} from './utils';
import type {PropKind} from './types';
import {
  awningGeo,
  awningStripeTexture,
  barnDoorTexture,
  barrelGeo,
  barrelTexture,
  brickFacadeTexture,
  chamferedBox,
  collarGeo,
  crateTexture,
  domeGeo,
  frondGeo,
  doorTexture,
  gambrelRoof,
  greenhouseTexture,
  hipRoof,
  iceBlockTexture,
  irregularCone,
  plankTexture,
  prismRoof,
  roofTileTexture,
  roundedBox,
  roundedBoxCentered,
  sandstoneTexture,
  shingleTexture,
  shopSignTexture,
  taperedBox,
  taperedCylinder,
  thatchTexture,
} from './graphicsKit';

// ============================================================================
// MULTI-MAP LOW-POLY ARENA BUILDER (5 Worlds: Thành phố, Nông trại, Đảo, Sa mạc, Băng tuyết)
// Shared geometries/materials, crisp mipmapped textures, zero z-fighting, flat at Y = 0
// ============================================================================

export interface SwallowableProp {
  id: number;
  kind: PropKind;
  minEf: number;
  massValue: number;
  scoreValue: number;
  baseRadius: number;
  baseHeight: number;
  halfW: number;
  halfD: number;
  isSolidBuilding: boolean;
  x: number;
  z: number;
  rotY: number;
  scale: number;
  colorHex: string;
  mesh: THREE.Object3D;
  alive: boolean;
  swallowing: boolean;
  swallowTime: number;
  swallowOwnerId: string | null;
  swallowStartX: number;
  swallowStartY: number;
  swallowStartZ: number;
  swallowAngle: number;
  respawnTimer: number;
  homeX: number;
  homeZ: number;
  isInstanced?: boolean;
  instancedIndex?: number;
}

export interface DrivingCar {
  mesh: THREE.Group;
  axis: 'x' | 'z';
  lanePos: number;
  pos: number;
  dir: 1 | -1;
  speed: number;
  active: boolean;
  propRef: SwallowableProp | null;
}

export interface CityBuildResult {
  root: THREE.Group;
  props: SwallowableProp[];
  solidBuildings: SwallowableProp[];
  drivingCars: DrivingCar[];
  cloudsGroup: THREE.Group;
  stormCloudGroup: THREE.Group;
  waterMesh: THREE.Mesh;
  waterTexA: THREE.CanvasTexture;
  waterTexB: THREE.CanvasTexture;
  foamMat: THREE.MeshBasicMaterial;
  boundaryRingMat: THREE.MeshBasicMaterial;
  roadMat: THREE.MeshStandardMaterial;
  animatedRotors: THREE.Object3D[];
  bobbingProps: {mesh: THREE.Object3D; baseY: number; phase: number}[];
  dispose: () => void;
}

function configureCrispTexture(
  tex: THREE.CanvasTexture,
  anisotropy = 8,
  repeat = false,
): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = anisotropy;
  tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createMapGroundTexture(mapId: MapId): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 2048;
  const ctx = c.getContext('2d')!;
  ctx.scale(4, 4); // draw in 512-space, render at 2048 for crisp detail
  // deterministic speckle helper for surface detail
  let speckleSeed = 1234567;
  const srnd = () => {
    speckleSeed = (speckleSeed * 1103515245 + 12345) % 2147483648;
    return speckleSeed / 2147483648;
  };
  const speckle = (count: number, color: string, maxR: number, alpha = 0.5) => {
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha;
    for (let i = 0; i < count; i++) {
      const x = srnd() * 512;
      const y = srnd() * 512;
      const r = 0.6 + srnd() * maxR;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  if (mapId === 'city') {
    ctx.fillStyle = '#6cc067';
    ctx.fillRect(0, 0, 512, 512);
    // Astra grass tile as the park/lawn base (roads are painted over it).
    drawGroundTileBase(ctx, 'grass');
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#65b860';
    for (let i = 0; i < 16; i += 2) ctx.fillRect(i * 32, 0, 32, 512);
    ctx.globalAlpha = 1;

    const gridCenters = [85, 192, 320, 427];
    const roadW = 36;
    ctx.fillStyle = '#cbd5e1';
    gridCenters.forEach((pos) => {
      ctx.fillRect(0, pos - roadW / 2 - 7, 512, roadW + 14);
      ctx.fillRect(pos - roadW / 2 - 7, 0, roadW + 14, 512);
    });
    ctx.fillStyle = '#334155';
    gridCenters.forEach((pos) => {
      ctx.fillRect(0, pos - roadW / 2, 512, roadW);
      ctx.fillRect(pos - roadW / 2, 0, roadW, 512);
    });
    // Astra asphalt tile textured over the road bands (rotated for horizontal roads).
    const roadImg = getGroundTileImage('road');
    if (roadImg) {
      ctx.save();
      ctx.globalAlpha = 0.62;
      gridCenters.forEach((pos) => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(pos - roadW / 2, 0, roadW, 512);
        ctx.clip();
        for (let y = 0; y < 512; y += 128) ctx.drawImage(roadImg, pos - 64, y, 128, 128);
        ctx.restore();
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, pos - roadW / 2, 512, roadW);
        ctx.clip();
        ctx.translate(256, pos);
        ctx.rotate(Math.PI / 2);
        for (let y = -256; y < 256; y += 128) ctx.drawImage(roadImg, -64, y, 128, 128);
        ctx.restore();
      });
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 14]);
    gridCenters.forEach((pos) => {
      ctx.beginPath();
      ctx.moveTo(0, pos);
      ctx.lineTo(512, pos);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, 512);
      ctx.stroke();
    });
    ctx.setLineDash([]);
    ctx.fillStyle = '#f1f5f9';
    gridCenters.forEach((rx) => {
      gridCenters.forEach((rz) => {
        for (let s = -12; s <= 12; s += 6) {
          ctx.fillRect(rx + s - 1.8, rz - roadW / 2 - 4, 3.6, 7);
          ctx.fillRect(rx + s - 1.8, rz + roadW / 2 - 3, 3.6, 7);
          ctx.fillRect(rx - roadW / 2 - 4, rz + s - 1.8, 7, 3.6);
          ctx.fillRect(rx + roadW / 2 - 3, rz + s - 1.8, 7, 3.6);
        }
      });
    });
    // Parking bays along roads + central plaza with fountain ring (v1 richness)
    ctx.strokeStyle = 'rgba(241,245,249,0.85)';
    ctx.lineWidth = 1.6;
    gridCenters.forEach((pos) => {
      for (let s = 30; s < 512; s += 26) {
        ctx.strokeRect(s, pos - roadW / 2 - 13, 20, 9);
        ctx.strokeRect(s, pos + roadW / 2 + 4, 20, 9);
        ctx.strokeRect(pos - roadW / 2 - 13, s, 9, 20);
        ctx.strokeRect(pos + roadW / 2 + 4, s, 9, 20);
      }
    });
    ctx.fillStyle = '#e7e5e4';
    ctx.beginPath();
    ctx.arc(256, 256, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d6d3d1';
    ctx.lineWidth = 2;
    for (let r = 12; r <= 40; r += 9) {
      ctx.beginPath();
      ctx.arc(256, 256, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(256, 256, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.arc(256, 256, 7, 0, Math.PI * 2);
    ctx.fill();
    speckle(260, '#4ade80', 1.6, 0.35);
    speckle(140, '#fda4af', 1.1, 0.5);
    speckle(120, '#fde047', 1.0, 0.45);
  } else if (mapId === 'farm') {
    // Lush meadow base
    ctx.fillStyle = '#84cc16';
    ctx.fillRect(0, 0, 512, 512);
    // Astra grass tile under the crop plots.
    drawGroundTileBase(ctx, 'grass');
    // Rice fields & plowed crop plots
    const plots: [number, number, number, number, string, string][] = [
      [42, 42, 130, 110, '#65a30d', '#a3e635'],
      [340, 42, 130, 110, '#d97706', '#fbbf24'],
      [42, 360, 130, 110, '#ca8a04', '#facc15'],
      [340, 360, 130, 110, '#4d7c0f', '#84cc16'],
      [42, 188, 120, 136, '#92400e', '#b45309'],
      [350, 188, 120, 136, '#15803d', '#4ade80'],
    ];
    plots.forEach(([px, py, pw, ph, c1, c2]) => {
      ctx.fillStyle = c1;
      ctx.fillRect(px, py, pw, ph);
      // soil furrows + crop rows with dotted seedlings
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      for (let r = 6; r < ph - 6; r += 9) {
        ctx.fillRect(px + 5, py + r, pw - 10, 2.4);
      }
      ctx.fillStyle = c2;
      for (let r = 8; r < ph - 8; r += 16) {
        ctx.fillRect(px + 8, py + r, pw - 16, 7);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      for (let r = 10; r < ph - 8; r += 16) {
        for (let cx = px + 12; cx < px + pw - 10; cx += 11) {
          ctx.beginPath();
          ctx.arc(cx, py + r + 3.5, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.strokeStyle = 'rgba(120,72,20,0.8)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(px + 1.5, py + 1.5, pw - 3, ph - 3);
    });
    // Packed dirt loop track
    ctx.strokeStyle = '#c29b61';
    ctx.lineWidth = 34;
    ctx.strokeRect(102, 102, 308, 308);
    ctx.strokeStyle = '#d6b47c';
    ctx.lineWidth = 24;
    ctx.strokeRect(102, 102, 308, 308);
    // Small farm ponds with reed edges + lily pads
    const pond = (cx: number, cy: number, rx: number, ry: number) => {
      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath();
      ctx.ellipse(cx - rx * 0.25, cy - ry * 0.3, rx * 0.55, ry * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const ex = cx + Math.cos(a) * rx;
        const ey = cy + Math.sin(a) * ry;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex + Math.cos(a) * 3, ey - 7 - (i % 3) * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.ellipse(cx + rx * 0.3, cy + ry * 0.2, 5, 3.4, 0.4, 0, Math.PI * 2);
      ctx.fill();
    };
    pond(256, 388, 44, 28);
    pond(256, 124, 38, 22);
    // central dirt crossroads + turning circle where players spawn
    ctx.fillStyle = '#d9a441';
    ctx.fillRect(240, 0, 32, 512);
    ctx.fillRect(0, 240, 512, 32);
    ctx.beginPath();
    ctx.arc(256, 256, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,72,20,0.5)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(256, 256, 42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(256, 256, 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.arc(256, 256, 6, 0, Math.PI * 2);
    ctx.fill();
    // tire tracks on the dirt loop
    ctx.strokeStyle = 'rgba(120,72,20,0.35)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([10, 8]);
    ctx.strokeRect(96, 96, 320, 320);
    ctx.strokeRect(108, 108, 296, 296);
    ctx.setLineDash([]);
    speckle(200, '#a3e635', 1.5, 0.4);
    speckle(90, '#fef08a', 1.1, 0.5);
  } else if (mapId === 'island') {
    // Shallow turquoise water rim -> sandy beach ring -> lush tropical center
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(256, 256, 240, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(256, 256, 210, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.arc(256, 256, 165, 0, Math.PI * 2);
    ctx.fill();
    // Astra island tile (grass + sand patches) inside the tropical center.
    ctx.save();
    ctx.beginPath();
    ctx.arc(256, 256, 165, 0, Math.PI * 2);
    ctx.clip();
    drawGroundTileBase(ctx, 'island');
    ctx.restore();
    // Sandy beach ring path
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.arc(256, 256, 178, 0, Math.PI * 2);
    ctx.stroke();
    // Dark volcanic rock ring at center + lava cracks
    ctx.fillStyle = '#57534e';
    ctx.beginPath();
    ctx.arc(256, 256, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 2.6;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.3;
      ctx.beginPath();
      ctx.moveTo(256 + Math.cos(a) * 10, 256 + Math.sin(a) * 10);
      ctx.lineTo(256 + Math.cos(a + 0.22) * 30, 256 + Math.sin(a + 0.22) * 30);
      ctx.lineTo(256 + Math.cos(a - 0.12) * 46, 256 + Math.sin(a - 0.12) * 46);
      ctx.stroke();
    }
    // wet-sand band + foam scallops at the waterline
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(256 + Math.cos(a) * 238, 256 + Math.sin(a) * 238, 7, a, a + 2.2);
      ctx.stroke();
    }
    // shells + starfish speckles on the beach ring
    for (let i = 0; i < 70; i++) {
      const a = srnd() * Math.PI * 2;
      const r = 168 + srnd() * 62;
      const x = 256 + Math.cos(a) * r;
      const y = 256 + Math.sin(a) * r;
      ctx.fillStyle = i % 3 === 0 ? '#fb923c' : i % 3 === 1 ? '#fda4af' : '#ffffff';
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(x, y, 1.4 + srnd() * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    speckle(160, '#22c55e', 1.7, 0.3);
  } else if (mapId === 'desert') {
    // Warm sandstone & sweeping wind-swept dunes
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 0, 512, 512);
    // Astra sand tile as the dune base.
    drawGroundTileBase(ctx, 'sand');
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#fbbf24' : '#d97706';
      ctx.globalAlpha = 0.25;
      ctx.beginPath();
      ctx.ellipse((i * 73) % 512, (i * 97) % 512, 120, 46, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Worn caravan trail
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 28;
    ctx.globalAlpha = 0.32;
    ctx.strokeRect(108, 108, 296, 296);
    ctx.globalAlpha = 1;
    // Dune crest shading lines
    ctx.strokeStyle = 'rgba(180,83,9,0.4)';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 10; i++) {
      const y0 = 30 + i * 52;
      ctx.beginPath();
      ctx.moveTo(0, y0);
      ctx.bezierCurveTo(140, y0 - 26, 340, y0 + 26, 512, y0 - 12);
      ctx.stroke();
    }
    // Shimmering desert oasis with reed fringe + reflective sparkle
    ctx.fillStyle = '#65a30d';
    ctx.beginPath();
    ctx.ellipse(256, 256, 62, 50, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#06b6d4';
    ctx.beginPath();
    ctx.ellipse(256, 256, 42, 32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a5f3fc';
    ctx.beginPath();
    ctx.ellipse(240, 244, 20, 10, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const ex = 256 + Math.cos(a) * 42;
      const ey = 256 + Math.sin(a) * 32;
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex + Math.cos(a) * 3, ey - 6 - (i % 3) * 2);
      ctx.stroke();
    }
    speckle(220, '#b45309', 1.4, 0.35);
    speckle(90, '#fef3c7', 1.2, 0.5);
  } else {
    // Snow: bright crisp powder + central frozen lake + icy ring
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 0, 512, 512);
    // Astra snow tile as the powder base.
    drawGroundTileBase(ctx, 'snow');
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#e2e8f0';
    for (let i = 0; i < 14; i++) {
      ctx.beginPath();
      ctx.arc((i * 89) % 512, (i * 61) % 512, 52, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Snow-packed ski loop
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 26;
    ctx.strokeRect(98, 98, 316, 316);
    // Central frozen lake with a branching crack network
    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath();
    ctx.ellipse(256, 256, 72, 56, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(224,242,254,0.5)';
    ctx.beginPath();
    ctx.ellipse(232, 238, 30, 16, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 2.4;
    const crack = (x: number, y: number, ang: number, len: number, depth: number) => {
      if (depth <= 0 || len < 6) return;
      const nx = x + Math.cos(ang) * len;
      const ny = y + Math.sin(ang) * len * 0.78;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(nx, ny);
      ctx.stroke();
      crack(nx, ny, ang + 0.5, len * 0.62, depth - 1);
      crack(nx, ny, ang - 0.42, len * 0.55, depth - 1);
    };
    crack(256, 256, 0.4, 34, 3);
    crack(256, 256, 2.4, 30, 3);
    crack(256, 256, 4.2, 32, 3);
    crack(256, 256, 5.6, 26, 2);
    // snow sparkle + footprints
    speckle(320, '#ffffff', 1.1, 0.8);
    speckle(120, '#bae6fd', 1.0, 0.55);
    ctx.fillStyle = 'rgba(148,163,184,0.5)';
    for (let i = 0; i < 22; i++) {
      const x = 60 + i * 19;
      const y = 140 + Math.sin(i * 0.7) * 14 + (i % 2) * 7;
      ctx.beginPath();
      ctx.ellipse(x, y, 2.6, 1.7, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // --- Round-3 wear & detail overlay (path wear, cracks, drifts) ---
  if (mapId === 'city') {
    // Asphalt repair patches + hairline cracks on the road grid
    ctx.fillStyle = 'rgba(15,23,42,0.35)';
    for (let i = 0; i < 26; i++) {
      const onV = srnd() < 0.5;
      const road = [85, 192, 320, 427][Math.floor(srnd() * 4)];
      const along = srnd() * 512;
      const off = (srnd() - 0.5) * 22;
      ctx.fillRect(onV ? road + off - 7 : along - 7, onV ? along - 5 : road + off - 5, 14, 10);
    }
    ctx.strokeStyle = 'rgba(15,23,42,0.4)';
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 18; i++) {
      const x = srnd() * 512;
      const y = srnd() * 512;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (srnd() - 0.5) * 26, y + (srnd() - 0.5) * 26);
      ctx.lineTo(x + (srnd() - 0.5) * 40, y + (srnd() - 0.5) * 40);
      ctx.stroke();
    }
    speckle(300, '#475569', 1.0, 0.25);
  } else if (mapId === 'farm') {
    // Worn bare-earth patches at crossroads + extra straw flecks
    ctx.fillStyle = 'rgba(146,64,14,0.28)';
    for (let i = 0; i < 14; i++) {
      ctx.beginPath();
      ctx.ellipse(256 + (srnd() - 0.5) * 90, 256 + (srnd() - 0.5) * 90, 10 + srnd() * 16, 6 + srnd() * 9, srnd() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    speckle(240, '#fde68a', 1.2, 0.5);
    speckle(140, '#78350f', 1.0, 0.3);
  } else if (mapId === 'island') {
    // Lush grass patchiness + darker wet sand near the waterline
    ctx.fillStyle = 'rgba(21,128,61,0.3)';
    for (let i = 0; i < 16; i++) {
      const a = srnd() * Math.PI * 2;
      const r = srnd() * 140;
      ctx.beginPath();
      ctx.ellipse(256 + Math.cos(a) * r, 256 + Math.sin(a) * r, 12 + srnd() * 18, 7 + srnd() * 10, srnd() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(202,138,4,0.45)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(256, 256, 228, 0, Math.PI * 2);
    ctx.stroke();
  } else if (mapId === 'desert') {
    // Pebble clusters + wind-ripple micro lines
    speckle(260, '#92400e', 1.3, 0.4);
    speckle(120, '#fff7ed', 0.9, 0.5);
    ctx.strokeStyle = 'rgba(255,247,237,0.35)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 22; i++) {
      const x = srnd() * 480;
      const y = srnd() * 512;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 14, y - 4, x + 30, y);
      ctx.stroke();
    }
  } else {
    // Blue drift shading + second footprint trail
    ctx.fillStyle = 'rgba(147,197,253,0.22)';
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      ctx.ellipse(srnd() * 512, srnd() * 512, 26 + srnd() * 30, 10 + srnd() * 12, srnd() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(148,163,184,0.45)';
    for (let i = 0; i < 18; i++) {
      const x = 90 + i * 20;
      const y = 392 + Math.cos(i * 0.6) * 12 + (i % 2) * 7;
      ctx.beginPath();
      ctx.ellipse(x, y, 2.6, 1.7, -0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return configureCrispTexture(new THREE.CanvasTexture(c), 16, false);
}

function createWindowFacadeTexture(wallColor: string): THREE.CanvasTexture {
  // Sharp 512px facade: brick courses, framed windows with mullions/sills/lintels
  return brickFacadeTexture(wallColor, 512);
}

function createWaterTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  for (let r = 0; r < 8; r++) {
    for (let i = 0; i < 4; i++) {
      const x = i * 64 + (r % 2) * 32;
      const y = r * 32 + 14;
      ctx.beginPath();
      ctx.arc(x, y, 15, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = 'rgba(186,230,253,0.8)';
  ctx.lineWidth = 2;
  for (let r = 0; r < 8; r++) {
    for (let i = 0; i < 4; i++) {
      const x = i * 64 + ((r + 1) % 2) * 32 + 16;
      const y = r * 32 + 26;
      ctx.beginPath();
      ctx.arc(x, y, 11, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(26, 26);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const PASTEL_WALLS = ['#fda4af', '#fde68a', '#93c5fd', '#c4b5fd', '#a7f3d0', '#fdba74', '#f1f5f9'];
const CAR_COLORS = ['#ef4444', '#3b82f6', '#facc15', '#10b981', '#ec4899', '#f97316', '#f8fafc'];

export function buildMapArena(mapId: MapId = 'city', seed = 2026): CityBuildResult {
  const mapCfg = MAP_BY_ID[mapId];
  const rng = createSeededRandom(seed + mapId.length * 137);
  const root = new THREE.Group();
  const disposables: Array<{dispose: () => void}> = [];
  const props: SwallowableProp[] = [];
  const solidBuildings: SwallowableProp[] = [];
  const drivingCars: DrivingCar[] = [];
  const animatedRotors: THREE.Object3D[] = [];
  const bobbingProps: {mesh: THREE.Object3D; baseY: number; phase: number}[] = [];
  let nextId = 1;

  // Shared unit geometries (bottom strictly at y = 0 where appropriate)
  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  unitBoxGeo.translate(0, 0.5, 0);
  const centeredBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  const unitCylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
  unitCylGeo.translate(0, 0.5, 0);
  const unitConeGeo = new THREE.ConeGeometry(0.55, 1, 7);
  unitConeGeo.translate(0, 0.5, 0);
  const unitSphereGeo = new THREE.IcosahedronGeometry(0.5, 1);
  const unitWheelGeo = new THREE.CylinderGeometry(1, 1, 1, 8);
  unitWheelGeo.rotateZ(Math.PI / 2);
  disposables.push(unitBoxGeo, centeredBoxGeo, unitCylGeo, unitConeGeo, unitSphereGeo, unitWheelGeo);

  const registerProp = (
    mesh: THREE.Object3D,
    kind: PropKind,
    minEf: number,
    massValue: number,
    scoreValue: number,
    baseRadius: number,
    baseHeight: number,
    x: number,
    z: number,
    colorHex: string,
    opts?: {isSolid?: boolean; halfW?: number; halfD?: number; rotY?: number; scale?: number; isInstanced?: boolean; instancedIndex?: number},
  ): SwallowableProp => {
    const p: SwallowableProp = {
      id: nextId++,
      kind,
      minEf,
      massValue,
      scoreValue,
      baseRadius,
      baseHeight,
      halfW: opts?.halfW ?? baseRadius * 0.72,
      halfD: opts?.halfD ?? baseRadius * 0.72,
      isSolidBuilding: Boolean(opts?.isSolid),
      x,
      z,
      homeX: x,
      homeZ: z,
      rotY: opts?.rotY ?? 0,
      scale: opts?.scale ?? 1,
      colorHex,
      mesh,
      alive: true,
      swallowing: false,
      swallowTime: 0,
      swallowOwnerId: null,
      swallowStartX: x,
      swallowStartY: 0,
      swallowStartZ: z,
      swallowAngle: 0,
      respawnTimer: 0,
      isInstanced: opts?.isInstanced,
      instancedIndex: opts?.instancedIndex,
    };
    props.push(p);
    if (p.isSolidBuilding) solidBuildings.push(p);
    return p;
  };

  // --- Shared Ocean / Base Ground / Boundary Wall ---
  const waterGeo = new THREE.PlaneGeometry(2400, 2400);
  waterGeo.rotateX(-Math.PI / 2);
  const waterTex = createWaterTexture();
  const waterMat = new THREE.MeshStandardMaterial({
    color: mapCfg.waterColor,
    map: waterTex,
    roughness: mapId === 'snow' ? 0.18 : 0.3,
    metalness: mapId === 'snow' ? 0.28 : 0.12,
    depthWrite: true,
    side: THREE.FrontSide,
  });
  disposables.push(waterTex);
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = -4.5;
  waterMesh.renderOrder = -10;
  root.add(waterMesh);
  disposables.push(waterGeo, waterMat);

  // Second shimmer layer scrolling the opposite way (animated in Game loop)
  const waterTexB = createWaterTexture();
  waterTexB.repeat.set(17, 17);
  const waterMatB = new THREE.MeshBasicMaterial({
    map: waterTexB,
    color: '#e0f2fe',
    transparent: true,
    opacity: mapId === 'snow' ? 0.16 : 0.3,
    depthWrite: false,
  });
  const waterMeshB = new THREE.Mesh(waterGeo, waterMatB);
  waterMeshB.position.y = -4.32;
  waterMeshB.renderOrder = -9;
  root.add(waterMeshB);
  disposables.push(waterTexB, waterMatB);

  const plinthColor = mapId === 'snow' ? '#cbd5e1' : mapId === 'desert' ? '#c28342' : '#e6d3a7';
  const plinthGeo = taperedBox(434, 434, 412, 412, 3.2);
  const plinthMat = new THREE.MeshStandardMaterial({color: plinthColor, roughness: 0.92});
  const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
  plinthMesh.position.y = -3.55; // taperedBox base-origin: top at -0.35
  root.add(plinthMesh);

  const shoreGeo = taperedBox(452, 452, 428, 428, 2.0);
  const shoreMat = new THREE.MeshStandardMaterial({
    color: mapId === 'snow' ? '#94a3b8' : '#b89f6d',
    roughness: 0.95,
  });
  const shoreMesh = new THREE.Mesh(shoreGeo, shoreMat);
  shoreMesh.position.y = -4.85; // taperedBox base-origin: top at -2.85
  root.add(shoreMesh);
  disposables.push(plinthGeo, plinthMat, shoreGeo, shoreMat);

  // Foam ring lapping the island shore (pulses via bobbingProps scale trick)
  const foamGeo = new THREE.RingGeometry(212, 226, 72);
  foamGeo.rotateX(-Math.PI / 2);
  const foamMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });
  const foamMesh = new THREE.Mesh(foamGeo, foamMat);
  foamMesh.position.y = -4.2;
  foamMesh.renderOrder = 1;
  root.add(foamMesh);
  disposables.push(foamGeo, foamMat);

  const roadTex = createMapGroundTexture(mapId);
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness: mapId === 'snow' ? 0.62 : 0.88,
    metalness: mapId === 'snow' ? 0.08 : 0.04,
    depthWrite: true,
    side: THREE.FrontSide,
  });
  const groundGeo = new THREE.BoxGeometry(400, 1.4, 400);
  const groundMesh = new THREE.Mesh(groundGeo, roadMat);
  groundMesh.position.y = -0.7; // top strictly at y = 0.0
  groundMesh.receiveShadow = true;
  root.add(groundMesh);
  disposables.push(roadTex, roadMat, groundGeo);

  const boundaryGeo = new THREE.CylinderGeometry(193, 193, 12, 64, 1, true);
  const boundaryRingMat = new THREE.MeshBasicMaterial({
    color: mapCfg.boundaryColor,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const boundaryWall = new THREE.Mesh(boundaryGeo, boundaryRingMat);
  boundaryWall.position.y = 6.2;
  boundaryWall.renderOrder = 5;
  root.add(boundaryWall);
  const rimTorusGeo = new THREE.TorusGeometry(193, 1.15, 8, 64);
  rimTorusGeo.rotateX(Math.PI / 2);
  const rimTorusMat = new THREE.MeshBasicMaterial({color: mapCfg.boundaryColor});
  const rimTorus = new THREE.Mesh(rimTorusGeo, rimTorusMat);
  rimTorus.position.y = 0.72;
  root.add(rimTorus);
  disposables.push(boundaryGeo, boundaryRingMat, rimTorusGeo, rimTorusMat);

  // --- Astra scenery billboards: cartoon houses + props near the arena rim.
  // Pure decoration (not registered as swallowable props, no collision).
  {
    const houseByMap: Record<MapId, number[]> = {
      city: [1, 0, 1, 0],
      farm: [2, 0, 2, 0],
      island: [3, 3, 0, 3],
      desert: [4, 4, 0, 4],
      snow: [5, 5, 0, 5],
    };
    const propsByMap: Record<MapId, number[]> = {
      city: [PROP_CELL.bin, PROP_CELL.sign, PROP_CELL.bike, PROP_CELL.crate, PROP_CELL.chair, PROP_CELL.tree],
      farm: [PROP_CELL.crate, PROP_CELL.chair, PROP_CELL.tree, PROP_CELL.rock, PROP_CELL.sign, PROP_CELL.bike],
      island: [PROP_CELL.umbrella, PROP_CELL.tree, PROP_CELL.crate, PROP_CELL.chair, PROP_CELL.umbrella, PROP_CELL.rock],
      desert: [PROP_CELL.rock, PROP_CELL.crate, PROP_CELL.sign, PROP_CELL.umbrella, PROP_CELL.rock, PROP_CELL.chair],
      snow: [PROP_CELL.tree, PROP_CELL.rock, PROP_CELL.crate, PROP_CELL.tree, PROP_CELL.sign, PROP_CELL.rock],
    };
    const makeSprite = (tex: THREE.Texture, w: number, h: number, x: number, z: number) => {
      const mat = new THREE.SpriteMaterial({map: tex, transparent: true, depthWrite: false});
      const spr = new THREE.Sprite(mat);
      spr.center.set(0.5, 0.03);
      spr.scale.set(w, h, 1);
      spr.position.set(x, 0, z);
      spr.renderOrder = 4;
      root.add(spr);
      disposables.push(tex, mat);
    };
    const houseAngles = [0.5, 2.1, 3.6, 5.2];
    houseByMap[mapId].forEach((cell, i) => {
      const a = houseAngles[i];
      const r = 158 + (i % 2) * 14;
      const h = 17 + (i % 3) * 2.5;
      makeSprite(getHouseCellTexture(cell), h * 0.67, h, Math.cos(a) * r, Math.sin(a) * r);
    });
    const propAngles = [1.1, 1.8, 2.9, 4.2, 4.9, 5.8];
    propsByMap[mapId].forEach((cell, i) => {
      const a = propAngles[i];
      const r = 138 + (i % 3) * 12;
      const s = 5.2 + (i % 2) * 1.3;
      makeSprite(getPropCellTexture(cell), s, s, Math.cos(a) * r, Math.sin(a) * r);
    });
  }

  const dummy = new THREE.Object3D();

  // Helper to scatter instanced props safely
  const createInstancedScatter = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    count: number,
    kind: PropKind,
    minEf: number,
    massVal: number,
    scoreVal: number,
    radius: number,
    height: number,
    colorHex: string,
    posFn: (i: number) => {x: number; z: number; sc: number; rotY: number},
  ) => {
    const im = new THREE.InstancedMesh(geo, mat, count);
    im.castShadow = true;
    root.add(im);
    for (let i = 0; i < count; i++) {
      const {x, z, sc, rotY} = posFn(i);
      dummy.position.set(x, 0, z);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
      registerProp(im, kind, minEf, massVal, scoreVal, radius * sc, height * sc, x, z, colorHex, {
        isInstanced: true,
        instancedIndex: i,
        scale: sc,
        rotY,
      });
    }
    im.instanceMatrix.needsUpdate = true;
    return im;
  };

  // ============================================================================
  // MAP-SPECIFIC PROP POPULATION
  // ============================================================================
  if (mapId === 'city') {
    const sharedGlassMat = new THREE.MeshStandardMaterial({color: '#1e293b', roughness: 0.22, metalness: 0.65});
    const sharedTireMat = new THREE.MeshStandardMaterial({color: '#18181b', roughness: 0.9});
    const sharedCargoMat = new THREE.MeshStandardMaterial({color: '#f8fafc', roughness: 0.68});
    const sharedHouseRoofMat = new THREE.MeshStandardMaterial({color: '#f87171', roughness: 0.85});
    const sharedFlatRoofMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0', roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
    const sharedAcMat = new THREE.MeshStandardMaterial({color: '#94a3b8', roughness: 0.62});
    const sharedTankMat = new THREE.MeshStandardMaterial({color: '#60a5fa', roughness: 0.5});
    // Kit-textured shared materials (sharp tiles / stripes / doors / signs / crates)
    const roofTileTex = roofTileTexture('#ef4444', '#991b1b', 256);
    const roofTileMat = new THREE.MeshStandardMaterial({map: roofTileTex, roughness: 0.82});
    const slateTileTex = roofTileTexture('#64748b', '#334155', 256);
    const slateTileMat = new THREE.MeshStandardMaterial({map: slateTileTex, roughness: 0.8});
    const trimMat = new THREE.MeshStandardMaterial({color: '#f8fafc', roughness: 0.62});
    const stoneTrimMat = new THREE.MeshStandardMaterial({color: '#cbd5e1', roughness: 0.8});
    const brickTrimMat = new THREE.MeshStandardMaterial({color: '#b45309', roughness: 0.85});
    const doorTexCity = doorTexture('#7c2d12', 256);
    const doorMatCity = new THREE.MeshStandardMaterial({map: doorTexCity, roughness: 0.7});
    const awningTexA = awningStripeTexture('#ef4444', '#f8fafc', 256);
    const awningMatA = new THREE.MeshStandardMaterial({map: awningTexA, roughness: 0.75, side: THREE.DoubleSide});
    const awningTexB = awningStripeTexture('#0ea5e9', '#f8fafc', 256);
    const awningMatB = new THREE.MeshStandardMaterial({map: awningTexB, roughness: 0.75, side: THREE.DoubleSide});
    const signTexA = shopSignTexture('#dc2626', 256);
    const signMatA = new THREE.MeshStandardMaterial({map: signTexA, roughness: 0.6});
    const signTexB = shopSignTexture('#0284c7', 256);
    const signMatB = new THREE.MeshStandardMaterial({map: signTexB, roughness: 0.6});
    const crateTexCity = crateTexture(256);
    const crateMatCity = new THREE.MeshStandardMaterial({map: crateTexCity, roughness: 0.85});
    const barrelTexCity = barrelTexture(256);
    const barrelMatCity = new THREE.MeshStandardMaterial({map: barrelTexCity, roughness: 0.82});
    const headlightMat = new THREE.MeshBasicMaterial({color: '#fef9c3'});
    const taillightMat = new THREE.MeshBasicMaterial({color: '#f87171'});
    const bumperMat = new THREE.MeshStandardMaterial({color: '#334155', roughness: 0.45, metalness: 0.4});
    disposables.push(sharedGlassMat, sharedTireMat, sharedCargoMat, sharedHouseRoofMat, sharedFlatRoofMat, sharedAcMat, sharedTankMat,
      roofTileTex, roofTileMat, slateTileTex, slateTileMat, trimMat, stoneTrimMat, brickTrimMat, doorTexCity, doorMatCity,
      awningTexA, awningMatA, awningTexB, awningMatB, signTexA, signMatA, signTexB, signMatB, crateTexCity, crateMatCity,
      barrelTexCity, barrelMatCity, headlightMat, taillightMat, bumperMat);

    const facadeMats = new Map<string, THREE.MeshStandardMaterial>();
    PASTEL_WALLS.forEach((hex) => {
      const tex = createWindowFacadeTexture(hex);
      const m = new THREE.MeshStandardMaterial({map: tex, roughness: 0.76, metalness: 0.04});
      facadeMats.set(hex, m);
      disposables.push(tex, m);
    });
    const carBodyMats = new Map<string, THREE.MeshStandardMaterial>();
    CAR_COLORS.forEach((hex) => {
      const m = new THREE.MeshStandardMaterial({color: hex, roughness: 0.46, metalness: 0.14});
      carBodyMats.set(hex, m);
      disposables.push(m);
    });

    const worldRoadPositions = [-133, -50, 50, 133];
    const isOnRoad = (x: number, z: number, margin = 20) =>
      worldRoadPositions.some((r) => Math.abs(x - r) < margin || Math.abs(z - r) < margin);

    const coneGeo = new THREE.ConeGeometry(0.55, 1.5, 6);
    coneGeo.translate(0, 0.75, 0);
    const coneMat = new THREE.MeshStandardMaterial({color: '#f97316', roughness: 0.65});
    disposables.push(coneGeo, coneMat);
    createInstancedScatter(coneGeo, coneMat, 36, 'cone', 0, 4, 8, 1.0, 1.6, '#f97316', () => {
      const r = worldRoadPositions[Math.floor(rng() * 4)];
      const horiz = rng() < 0.5;
      const along = (rng() - 0.5) * 320;
      const side = rng() < 0.5 ? -15 : 15;
      return {x: Math.max(-175, Math.min(175, horiz ? along : r + side)), z: Math.max(-175, Math.min(175, horiz ? r + side : along)), sc: 1, rotY: rng() * 6.28};
    });

    const binGeo = new THREE.CylinderGeometry(0.65, 0.55, 1.8, 7);
    binGeo.translate(0, 0.9, 0);
    const binMat = new THREE.MeshStandardMaterial({color: '#0ea5e9', roughness: 0.55});
    disposables.push(binGeo, binMat);
    createInstancedScatter(binGeo, binMat, 32, 'bin', 0, 5, 10, 1.1, 1.8, '#0ea5e9', () => {
      const r = worldRoadPositions[Math.floor(rng() * 4)];
      const horiz = rng() < 0.5;
      const along = (rng() - 0.5) * 320;
      const side = rng() < 0.5 ? -18.5 : 18.5;
      return {x: Math.max(-175, Math.min(175, horiz ? along : r + side)), z: Math.max(-175, Math.min(175, horiz ? r + side : along)), sc: 1, rotY: rng() * 6.28};
    });

    // Trees
    const canopyGeo = new THREE.IcosahedronGeometry(2.3, 0);
    canopyGeo.translate(0, 4.9, 0);
    const canopyMat = new THREE.MeshStandardMaterial({color: '#22c55e', roughness: 0.85, flatShading: true});
    const trunkGeo = new THREE.CylinderGeometry(0.3, 0.52, 3.2, 8);
    trunkGeo.translate(0, 1.6, 0);
    const trunkMat = new THREE.MeshStandardMaterial({color: '#7c5338', roughness: 0.92});
    disposables.push(canopyGeo, canopyMat, trunkGeo, trunkMat);
    const tc = new THREE.InstancedMesh(canopyGeo, canopyMat, 48);
    const tt = new THREE.InstancedMesh(trunkGeo, trunkMat, 48);
    tc.castShadow = true;
    root.add(tc);
    root.add(tt);
    for (let i = 0; i < 48; i++) {
      let x = 0, z = 0;
      for (let t = 0; t < 16; t++) {
        x = (rng() - 0.5) * 336;
        z = (rng() - 0.5) * 336;
        if (!isOnRoad(x, z, 22) && Math.hypot(x, z) < 176) break;
      }
      const sc = 0.85 + rng() * 0.45;
      dummy.position.set(x, 0, z);
      dummy.rotation.set(0, rng() * 6.28, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      tc.setMatrixAt(i, dummy.matrix);
      tt.setMatrixAt(i, dummy.matrix);
      registerProp(tc, 'tree', 1, 12, 18, 2.2 * sc, 6.5 * sc, x, z, '#22c55e', {isInstanced: true, instancedIndex: i, scale: sc});
    }
    tc.instanceMatrix.needsUpdate = true;
    tt.instanceMatrix.needsUpdate = true;

    // Benches & Lamps
    const benchMat = new THREE.MeshStandardMaterial({color: '#d97706', roughness: 0.78});
    const legMat = new THREE.MeshStandardMaterial({color: '#334155', roughness: 0.6});
    disposables.push(benchMat, legMat);
    for (let i = 0; i < 14; i++) {
      let x = 0, z = 0;
      for (let t = 0; t < 12; t++) {
        x = (rng() - 0.5) * 280;
        z = (rng() - 0.5) * 280;
        if (!isOnRoad(x, z, 22) && Math.hypot(x, z) < 168) break;
      }
      const bg = new THREE.Group();
      [-0.32, 0, 0.32].forEach((sz) => {
        const slat = new THREE.Mesh(roundedBoxCentered(3.2, 0.16, 0.26, 0.06), benchMat);
        slat.position.set(0, 0.62, sz); bg.add(slat);
      });
      const back = new THREE.Mesh(roundedBoxCentered(3.2, 0.55, 0.16, 0.06), benchMat);
      back.position.set(0, 1.12, 0.46); back.rotation.x = -0.12; bg.add(back);
      [-1.25, 1.25].forEach((lx) => {
        const leg = new THREE.Mesh(taperedBox(0.3, 0.9, 0.22, 0.7, 0.58), legMat);
        leg.position.set(lx, 0, 0); bg.add(leg);
        const armrest = new THREE.Mesh(roundedBoxCentered(0.18, 0.12, 0.95, 0.05), legMat);
        armrest.position.set(lx, 0.95, 0); bg.add(armrest);
      });
      const ry = rng() * Math.PI;
      bg.position.set(x, 0, z); bg.rotation.y = ry; root.add(bg);
      registerProp(bg, 'bench', 0, 6, 12, 1.5, 1.4, x, z, '#d97706', {rotY: ry});
    }

    // Street lamps with warm glow halos along the roads
    const lampGlowMat = new THREE.MeshBasicMaterial({color: '#fef3c7', transparent: true, opacity: 0.32, depthWrite: false});
    const lampBulbMat = new THREE.MeshBasicMaterial({color: '#fde68a'});
    disposables.push(lampGlowMat, lampBulbMat);
    worldRoadPositions.forEach((rp) => {
      [-96, -16, 16, 96].forEach((off) => {
        [[rp + 13, off], [off, rp + 13]].forEach(([lx, lz]) => {
          const lg = new THREE.Group();
          const poleBase = new THREE.Mesh(taperedCylinder(0.34, 0.2, 0.9, 10), legMat);
          lg.add(poleBase);
          const pole = new THREE.Mesh(taperedCylinder(0.16, 0.09, 6.4, 10), legMat);
          pole.position.y = 0.6;
          lg.add(pole);
          const arm = new THREE.Mesh(roundedBoxCentered(1.9, 0.18, 0.18, 0.07), legMat);
          arm.position.set(0.85, 6.85, 0);
          arm.rotation.z = 0.1;
          lg.add(arm);
          const shade = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.4, 10, 1, true), legMat);
          shade.position.set(1.75, 6.55, 0);
          disposables.push(shade.geometry);
          lg.add(shade);
          const bulb = new THREE.Mesh(unitSphereGeo, lampBulbMat);
          bulb.position.set(1.75, 6.15, 0);
          bulb.scale.setScalar(0.55);
          lg.add(bulb);
          const halo = new THREE.Mesh(unitSphereGeo, lampGlowMat);
          halo.position.copy(bulb.position);
          halo.scale.setScalar(2.1);
          lg.add(halo);
          lg.position.set(lx, 0, lz);
          lg.rotation.y = rng() * 6.28;
          root.add(lg);
          registerProp(lg, 'lamp', 1, 9, 15, 1.2, 6.6, lx, lz, '#fde68a');
        });
      });
    });

    // Central plaza fountain (matches the painted plaza ring)
    const fountainStoneMat = new THREE.MeshStandardMaterial({color: '#e7e5e4', roughness: 0.7});
    const fountainWaterMat = new THREE.MeshStandardMaterial({color: '#38bdf8', roughness: 0.15, metalness: 0.35});
    const fountainJetMat = new THREE.MeshBasicMaterial({color: '#e0f2fe', transparent: true, opacity: 0.65, depthWrite: false});
    disposables.push(fountainStoneMat, fountainWaterMat, fountainJetMat);
    const fg = new THREE.Group();
    const basin = new THREE.Mesh(taperedCylinder(8.1, 7.3, 1.8, 24), fountainStoneMat); basin.castShadow = true; fg.add(basin);
    const basinRim = new THREE.Mesh(collarGeo(7.45, 0.42), fountainStoneMat); basinRim.position.y = 1.8; fg.add(basinRim);
    const fwater = new THREE.Mesh(unitCylGeo, fountainWaterMat); fwater.position.y = 1.55; fwater.scale.set(13.4, 0.3, 13.4); fg.add(fwater);
    const pedestal = new THREE.Mesh(unitCylGeo, fountainStoneMat); pedestal.position.y = 1.4; pedestal.scale.set(2.2, 3.4, 2.2); fg.add(pedestal);
    const upperBasin = new THREE.Mesh(taperedCylinder(2.9, 2.5, 0.9, 20), fountainStoneMat); upperBasin.position.y = 4.6; fg.add(upperBasin);
    const upperRim = new THREE.Mesh(collarGeo(2.6, 0.26), fountainStoneMat); upperRim.position.y = 5.5; fg.add(upperRim);
    const jet = new THREE.Mesh(unitConeGeo, fountainJetMat); jet.position.y = 5.2; jet.scale.set(1.6, 3.4, 1.6); fg.add(jet);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spout = new THREE.Mesh(unitSphereGeo, fountainJetMat);
      spout.position.set(Math.cos(a) * 5.2, 3.6, Math.sin(a) * 5.2);
      spout.scale.setScalar(0.8);
      fg.add(spout);
    }
    fg.position.set(0, 0, 0);
    root.add(fg);
    registerProp(fg, 'fountain', 2, 34, 58, 7.6, 8.6, 0, 0, '#38bdf8', {isSolid: true, halfW: 7.2, halfD: 7.2});

    // Buildings
    const tankGeo = new THREE.CylinderGeometry(1.1, 1.1, 2.2, 10);
    tankGeo.translate(0, 1.1, 0);
    disposables.push(tankGeo);

    // Enriched building builder: beveled trim, cornices, parapets, stepped towers,
    // L-shaped wings, gable roofs with tiles, shopfronts with awnings + signs.
    const buildCityBldg = (w: number, h: number, d: number, col: string, kind: 'house' | 'midBuilding' | 'skyscraper', variant = 0) => {
      const g = new THREE.Group();
      const facade = facadeMats.get(col)!;
      const bodyH = kind === 'skyscraper' ? h * 0.72 : h;
      const body = new THREE.Mesh(unitBoxGeo, facade);
      body.scale.set(w, bodyH, d); body.castShadow = true; body.receiveShadow = true; g.add(body);
      // tapered stone base plinth
      const base = new THREE.Mesh(taperedBox(w + 1.1, d + 1.1, w + 0.45, d + 0.45, 1.15), stoneTrimMat);
      g.add(base);
      // corner pillars (chamfered) — break the sharp box corners
      const pilH = bodyH;
      [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]].forEach(([cx, cz]) => {
        const pil = new THREE.Mesh(chamferedBox(0.85, pilH, 0.85, 0.22), variant % 2 === 0 ? trimMat : stoneTrimMat);
        pil.position.set(cx, 0, cz);
        g.add(pil);
      });
      // mid-floor cornice band on taller blocks
      if (bodyH > 12) {
        const band = new THREE.Mesh(roundedBox(w + 0.55, 0.55, d + 0.55, 0.18), trimMat);
        band.position.y = bodyH * 0.52;
        g.add(band);
      }
      if (kind === 'house') {
        // gable roof with tiles + ridge cap + chimney
        const roofH = 3.4 + (variant % 3) * 0.5;
        const roof = new THREE.Mesh(prismRoof(w + 1.6, roofH, d + 1.6), variant % 2 === 0 ? roofTileMat : slateTileMat);
        roof.position.y = h - 0.05;
        roof.rotation.y = variant % 2 === 0 ? 0 : Math.PI / 2;
        roof.castShadow = true;
        g.add(roof);
        const ridge = new THREE.Mesh(roundedBoxCentered(0.5, 0.42, d + 1.7, 0.16), brickTrimMat);
        ridge.position.y = h + roofH - 0.02;
        if (variant % 2 === 1) ridge.rotation.y = Math.PI / 2;
        g.add(ridge);
        const chimney = new THREE.Mesh(roundedBox(1.25, 2.6, 1.25, 0.18), brickTrimMat);
        chimney.position.set(w * 0.24, h + roofH * 0.45, -d * 0.16);
        g.add(chimney);
        const chimCap = new THREE.Mesh(taperedBox(1.7, 1.7, 1.3, 1.3, 0.5), stoneTrimMat);
        chimCap.position.set(w * 0.24, h + roofH * 0.45 + 2.6, -d * 0.16);
        g.add(chimCap);
        // door with frame texture + porch awning + step
        const door = new THREE.Mesh(centeredBoxGeo, doorMatCity);
        door.position.set(-w * 0.18, 1.85, -d / 2 - 0.09);
        door.scale.set(1.9, 3.5, 0.18);
        g.add(door);
        const porch = new THREE.Mesh(awningGeo(3.4, 1.7, 0.8), variant % 2 === 0 ? awningMatA : awningMatB);
        porch.position.set(-w * 0.18, 3.9, -d / 2);
        g.add(porch);
        const step = new THREE.Mesh(taperedBox(2.6, 1.5, 2.3, 1.2, 0.45), stoneTrimMat);
        step.position.set(-w * 0.18, 0, -d / 2 - 0.75);
        g.add(step);
        // shopfront variant: sign board + wide awning + glass front
        if (variant % 3 === 0) {
          const sign = new THREE.Mesh(roundedBoxCentered(4.6, 1.5, 0.35, 0.12), variant % 2 === 0 ? signMatA : signMatB);
          sign.position.set(w * 0.16, 4.6, -d / 2 - 0.28);
          g.add(sign);
          const shopAwning = new THREE.Mesh(awningGeo(5.2, 2.0, 0.9), variant % 2 === 0 ? awningMatB : awningMatA);
          shopAwning.position.set(w * 0.16, 3.75, -d / 2);
          g.add(shopAwning);
          const shopGlass = new THREE.Mesh(centeredBoxGeo, sharedGlassMat);
          shopGlass.position.set(w * 0.16, 1.7, -d / 2 - 0.07);
          shopGlass.scale.set(4.2, 3.2, 0.16);
          g.add(shopGlass);
        }
      } else {
        // cornice ledge + parapet frame
        const cornice = new THREE.Mesh(roundedBox(w + 0.9, 0.7, d + 0.9, 0.2), trimMat);
        cornice.position.y = bodyH - 0.15;
        g.add(cornice);
        const roofSlab = new THREE.Mesh(unitBoxGeo, sharedFlatRoofMat);
        roofSlab.position.set(0, bodyH + 0.5, 0); roofSlab.scale.set(w - 0.7, 0.35, d - 0.7); g.add(roofSlab);
        [[0, -d / 2 + 0.32, w - 0.4, 0.5], [0, d / 2 - 0.32, w - 0.4, 0.5]].forEach(([px, pz, pw, pd]) => {
          const par = new THREE.Mesh(roundedBox(pw, 1.05, pd, 0.14), stoneTrimMat);
          par.position.set(px, bodyH + 0.55, pz);
          g.add(par);
        });
        [[-w / 2 + 0.32, 0], [w / 2 - 0.32, 0]].forEach(([px, pz]) => {
          const par = new THREE.Mesh(roundedBox(0.5, 1.05, d - 1.3, 0.14), stoneTrimMat);
          par.position.set(px, bodyH + 0.55, pz);
          g.add(par);
        });
        // rooftop AC units (rounded) + vents
        const ac = new THREE.Mesh(roundedBox(1.9, 1.15, 1.5, 0.22), sharedAcMat);
        ac.position.set(-w * 0.22, bodyH + 0.65, d * 0.18); g.add(ac);
        const vent = new THREE.Mesh(taperedCylinder(0.42, 0.3, 1.3, 10), sharedAcMat);
        vent.position.set(w * 0.05, bodyH + 0.65, -d * 0.24); g.add(vent);
        if (kind === 'skyscraper') {
          // stepped tapered crown tier + water tank + antenna
          const tierH = h - bodyH;
          const tier = new THREE.Mesh(taperedBox(w * 0.74, d * 0.74, w * 0.6, d * 0.6, tierH), facade);
          tier.position.y = bodyH + 0.6;
          tier.castShadow = true;
          g.add(tier);
          const tierCap = new THREE.Mesh(roundedBox(w * 0.66, 0.6, d * 0.66, 0.18), trimMat);
          tierCap.position.y = bodyH + 0.6 + tierH;
          g.add(tierCap);
          const tank = new THREE.Mesh(tankGeo, sharedTankMat);
          tank.position.set(w * 0.18, bodyH + 1.25 + tierH, -d * 0.12); g.add(tank);
          const tankRoof = new THREE.Mesh(new THREE.ConeGeometry(1.45, 0.9, 10), sharedHouseRoofMat);
          tankRoof.position.set(w * 0.18, bodyH + 1.25 + tierH + 2.6, -d * 0.12);
          disposables.push(tankRoof.geometry);
          g.add(tankRoof);
          const antenna = new THREE.Mesh(taperedCylinder(0.09, 0.03, 4.2, 6), sharedAcMat);
          antenna.position.set(-w * 0.14, bodyH + 1.2 + tierH, d * 0.1);
          g.add(antenna);
          const beaconBall = new THREE.Mesh(unitSphereGeo, taillightMat);
          beaconBall.position.set(-w * 0.14, bodyH + 1.2 + tierH + 4.35, d * 0.1);
          beaconBall.scale.setScalar(0.42);
          g.add(beaconBall);
        } else if (variant % 2 === 0) {
          // L-shaped wing on alternate mid-rises (footprint variety, same plot)
          const wingW = w * 0.52, wingD = d * 0.6, wingH = bodyH * 0.62;
          const wing = new THREE.Mesh(unitBoxGeo, facade);
          wing.scale.set(wingW, wingH, wingD);
          wing.position.set(w / 2 - wingW / 2 + 0.4, 0, d / 2 - wingD / 2 + 0.4);
          wing.castShadow = true;
          g.add(wing);
          const wingRoof = new THREE.Mesh(hipRoof(wingW + 0.8, 1.7, wingD + 0.8, 0.4), slateTileMat);
          wingRoof.position.set(w / 2 - wingW / 2 + 0.4, wingH, d / 2 - wingD / 2 + 0.4);
          g.add(wingRoof);
          const wingBase = new THREE.Mesh(taperedBox(wingW + 0.8, wingD + 0.8, wingW + 0.3, wingD + 0.3, 1.0), stoneTrimMat);
          wingBase.position.set(w / 2 - wingW / 2 + 0.4, 0, d / 2 - wingD / 2 + 0.4);
          g.add(wingBase);
        }
        // ground-floor shopfront on mid-rises
        if (kind === 'midBuilding') {
          const sign = new THREE.Mesh(roundedBoxCentered(5.0, 1.6, 0.35, 0.12), variant % 2 === 0 ? signMatB : signMatA);
          sign.position.set(0, 4.9, -d / 2 - 0.3);
          g.add(sign);
          const shopAwning = new THREE.Mesh(awningGeo(6.4, 2.2, 1.0), variant % 2 === 0 ? awningMatA : awningMatB);
          shopAwning.position.set(0, 4.0, -d / 2);
          g.add(shopAwning);
          const shopGlass = new THREE.Mesh(centeredBoxGeo, sharedGlassMat);
          shopGlass.position.set(0, 1.85, -d / 2 - 0.08);
          shopGlass.scale.set(5.6, 3.5, 0.16);
          g.add(shopGlass);
        }
      }
      return g;
    };

    const blockCenters: [number, number][] = [
      [-92, -92], [0, -92], [92, -92],
      [-92, 0], [0, 0], [92, 0],
      [-92, 92], [0, 92], [92, 92],
      [-162, 0], [162, 0], [0, -162], [0, 162],
    ];
    blockCenters.forEach(([bx, bz], bIdx) => {
      if (bx === 0 && bz === 0) {
        [[-22, -22], [22, -22], [-22, 22], [22, 22]].forEach(([ox, oz], k) => {
          const col = PASTEL_WALLS[(bIdx + k) % PASTEL_WALLS.length];
          const w = 12.5, d = 12.5, h = 28 + k * 4;
          const m = buildCityBldg(w, h, d, col, 'skyscraper', k + bIdx);
          m.position.set(bx + ox, 0, bz + oz); root.add(m);
          registerProp(m, 'skyscraper', 4, 95, 160, 7.2, h, bx + ox, bz + oz, col, {isSolid: true, halfW: w * 0.5, halfD: d * 0.5});
        });
        return;
      }
      const subs: [number, number][] = Math.hypot(bx, bz) > 150 ? [[0, 0]] : [[-15, -14], [15, -14], [-15, 14], [15, 14]];
      subs.forEach(([ox, oz], sIdx) => {
        const px = bx + ox, pz = bz + oz;
        if (Math.hypot(px, pz) > 172) return;
        const r = rng();
        const kind: 'house' | 'midBuilding' | 'skyscraper' = r < 0.42 ? 'house' : r < 0.8 ? 'midBuilding' : 'skyscraper';
        const w = kind === 'house' ? 9.5 : kind === 'midBuilding' ? 11.5 : 13.0;
        const d = kind === 'house' ? 9.0 : kind === 'midBuilding' ? 11.0 : 12.5;
        const h = kind === 'house' ? 7.5 + rng() * 2.5 : kind === 'midBuilding' ? 14 + rng() * 6 : 24 + rng() * 12;
        const col = PASTEL_WALLS[(bIdx + sIdx) % PASTEL_WALLS.length];
        const m = buildCityBldg(w, h, d, col, kind, sIdx + bIdx);
        m.position.set(px, 0, pz); root.add(m);
        registerProp(m, kind, kind === 'house' ? 2 : kind === 'midBuilding' ? 3 : 4, kind === 'house' ? 24 : kind === 'midBuilding' ? 48 : 90, kind === 'house' ? 40 : kind === 'midBuilding' ? 85 : 150, Math.max(w, d) * 0.54, h, px, pz, col, {isSolid: true, halfW: w * 0.5, halfD: d * 0.5});
      });
    });

    // Crates & barrels (lathe-bulged) near sidewalks — EF0 street clutter
    const crateGeoCity = chamferedBox(1.7, 1.7, 1.7, 0.12);
    createInstancedScatter(crateGeoCity, crateMatCity, 26, 'bin', 0, 6, 11, 1.4, 1.7, '#d97706', () => {
      const r = worldRoadPositions[Math.floor(rng() * 4)];
      const horiz = rng() < 0.5;
      const along = (rng() - 0.5) * 300;
      const side = rng() < 0.5 ? -21 : 21;
      return {x: Math.max(-172, Math.min(172, horiz ? along : r + side)), z: Math.max(-172, Math.min(172, horiz ? r + side : along)), sc: 0.9 + rng() * 0.5, rotY: rng() * 6.28};
    });
    createInstancedScatter(barrelGeo(0.85, 1.9), barrelMatCity, 22, 'bin', 0, 7, 12, 1.2, 1.9, '#b45309', () => {
      const r = worldRoadPositions[Math.floor(rng() * 4)];
      const horiz = rng() < 0.5;
      const along = (rng() - 0.5) * 300;
      const side = rng() < 0.5 ? -22.5 : 22.5;
      return {x: Math.max(-172, Math.min(172, horiz ? along : r + side)), z: Math.max(-172, Math.min(172, horiz ? r + side : along)), sc: 1, rotY: rng() * 6.28};
    });

    // Round-3 street scatter: hydrants, mailboxes, planters (all swallowable)
    const roadsidePos = (sideDist: number) => () => {
      const r = worldRoadPositions[Math.floor(rng() * 4)];
      const horiz = rng() < 0.5;
      const along = (rng() - 0.5) * 310;
      const side = rng() < 0.5 ? -sideDist : sideDist;
      return {
        x: Math.max(-174, Math.min(174, horiz ? along : r + side)),
        z: Math.max(-174, Math.min(174, horiz ? r + side : along)),
        sc: 0.9 + rng() * 0.35,
        rotY: rng() * 6.28,
      };
    };
    const hydrantGeo = new THREE.CylinderGeometry(0.3, 0.42, 1.05, 8);
    hydrantGeo.translate(0, 0.52, 0);
    const hydrantMat = new THREE.MeshStandardMaterial({color: '#dc2626', roughness: 0.5, metalness: 0.2});
    disposables.push(hydrantGeo, hydrantMat);
    createInstancedScatter(hydrantGeo, hydrantMat, 20, 'bin', 0, 4, 9, 0.85, 1.05, '#dc2626', roadsidePos(19.5));
    const mailboxMat = new THREE.MeshStandardMaterial({color: '#2563eb', roughness: 0.55, metalness: 0.15});
    disposables.push(mailboxMat);
    createInstancedScatter(roundedBox(1.0, 1.25, 0.7, 0.18), mailboxMat, 16, 'bin', 0, 5, 10, 1.0, 1.25, '#2563eb', roadsidePos(20.5));
    const planterMat = new THREE.MeshStandardMaterial({color: '#b45309', roughness: 0.85});
    const shrubMatCity = new THREE.MeshStandardMaterial({color: '#22c55e', roughness: 0.85, flatShading: true});
    disposables.push(planterMat, shrubMatCity);
    createInstancedScatter(chamferedBox(1.5, 0.8, 1.5, 0.1), planterMat, 20, 'bin', 0, 5, 10, 1.2, 0.8, '#b45309', roadsidePos(21));
    createInstancedScatter(unitSphereGeo, shrubMatCity, 20, 'bin', 0, 3, 7, 1.0, 1.0, '#22c55e', roadsidePos(21));

    // Driving Cars & Trucks
    for (let i = 0; i < 20; i++) {
      const isTruck = i < 6;
      const col = CAR_COLORS[i % CAR_COLORS.length];
      const g = new THREE.Group();
      const bodyMat = carBodyMats.get(col)!;
      if (isTruck) {
        const cargo = new THREE.Mesh(roundedBox(2.6, 2.5, 4.6, 0.22), sharedCargoMat); cargo.position.set(0, 0.6, 1.1); cargo.castShadow = true; g.add(cargo);
        const cargoStripe = new THREE.Mesh(centeredBoxGeo, bodyMat); cargoStripe.position.set(0, 1.85, 1.1); cargoStripe.scale.set(2.66, 0.4, 4.66); g.add(cargoStripe);
        const cab = new THREE.Mesh(taperedBox(2.4, 2.1, 2.05, 1.75, 2.0), bodyMat); cab.position.set(0, 0.55, -2.25); g.add(cab);
        const windshield = new THREE.Mesh(centeredBoxGeo, sharedGlassMat); windshield.position.set(0, 1.95, -3.18); windshield.rotation.x = 0.18; windshield.scale.set(1.9, 0.8, 0.14); g.add(windshield);
        const grille = new THREE.Mesh(roundedBoxCentered(1.7, 0.55, 0.16, 0.06), bumperMat); grille.position.set(0, 0.95, -3.32); g.add(grille);
        [-0.82, 0.82].forEach((hx) => {
          const hl = new THREE.Mesh(unitSphereGeo, headlightMat); hl.position.set(hx, 1.35, -3.3); hl.scale.set(0.34, 0.34, 0.2); g.add(hl);
          const tl = new THREE.Mesh(centeredBoxGeo, taillightMat); tl.position.set(hx, 1.1, 3.42); tl.scale.set(0.36, 0.3, 0.12); g.add(tl);
        });
        const bumperF = new THREE.Mesh(roundedBoxCentered(2.5, 0.32, 0.3, 0.1), bumperMat); bumperF.position.set(0, 0.5, -3.35); g.add(bumperF);
      } else {
        const ch = new THREE.Mesh(roundedBox(2.1, 0.94, 4.1, 0.3), bodyMat); ch.position.set(0, 0.34, 0); ch.castShadow = true; g.add(ch);
        const hood = new THREE.Mesh(taperedBox(1.95, 1.15, 1.7, 0.85, 0.4), bodyMat); hood.position.set(0, 1.05, -1.45); g.add(hood);
        const cb = new THREE.Mesh(taperedBox(1.76, 2.12, 1.45, 1.7, 0.72), sharedGlassMat); cb.position.set(0, 1.29, 0.2); g.add(cb);
        const roofPanel = new THREE.Mesh(roundedBox(1.5, 0.14, 1.75, 0.06), bodyMat); roofPanel.position.set(0, 2.0, 0.2); g.add(roofPanel);
        [-0.72, 0.72].forEach((hx) => {
          const hl = new THREE.Mesh(unitSphereGeo, headlightMat); hl.position.set(hx, 0.85, -2.02); hl.scale.set(0.36, 0.3, 0.18); g.add(hl);
          const tl = new THREE.Mesh(centeredBoxGeo, taillightMat); tl.position.set(hx, 0.9, 2.04); tl.scale.set(0.42, 0.24, 0.12); g.add(tl);
          const mirror = new THREE.Mesh(roundedBoxCentered(0.28, 0.2, 0.12, 0.05), bodyMat); mirror.position.set(hx * 1.45, 1.45, -0.75); g.add(mirror);
        });
        const bumperF = new THREE.Mesh(roundedBoxCentered(2.15, 0.26, 0.26, 0.09), bumperMat); bumperF.position.set(0, 0.42, -2.08); g.add(bumperF);
        const bumperR = new THREE.Mesh(roundedBoxCentered(2.15, 0.26, 0.26, 0.09), bumperMat); bumperR.position.set(0, 0.42, 2.08); g.add(bumperR);
      }
      [[-1.05, -1.2], [1.05, -1.2], [-1.05, 1.2], [1.05, 1.2]].forEach(([wx, wz]) => {
        const w = new THREE.Mesh(unitWheelGeo, sharedTireMat); w.position.set(wx, 0.45, wz); w.scale.set(0.45, 0.36, 0.45); g.add(w);
      });
      const axis: 'x' | 'z' = i % 2 === 0 ? 'x' : 'z';
      const roadLine = worldRoadPositions[i % 4];
      const dir: 1 | -1 = i % 4 < 2 ? 1 : -1;
      const lanePos = roadLine + dir * 6.5;
      const startAlong = (rng() - 0.5) * 280;
      const x = axis === 'x' ? startAlong : lanePos;
      const z = axis === 'x' ? lanePos : startAlong;
      g.position.set(x, 0, z);
      g.rotation.y = axis === 'x' ? (dir === 1 ? -Math.PI / 2 : Math.PI / 2) : (dir === 1 ? Math.PI : 0);
      root.add(g);
      const pr = registerProp(g, isTruck ? 'truck' : 'car', isTruck ? 2 : 1, isTruck ? 22 : 14, isTruck ? 36 : 22, isTruck ? 3.2 : 2.3, 2.8, x, z, col, {rotY: g.rotation.y});
      drivingCars.push({mesh: g, axis, lanePos, pos: startAlong, dir, speed: isTruck ? 13 : 18, active: true, propRef: pr});
    }
  } else if (mapId === 'farm') {
    // --- FARM WORLD: rice fields, hay bales, fences, tractors, barns, silos, windmills ---
    const cropMat = new THREE.MeshStandardMaterial({color: '#eab308', roughness: 0.9});
    const hayMat = new THREE.MeshStandardMaterial({color: '#facc15', roughness: 0.88});
    const woodMat = new THREE.MeshStandardMaterial({color: '#92400e', roughness: 0.86});
    const barnRedMat = new THREE.MeshStandardMaterial({color: '#dc2626', roughness: 0.72});
    const whiteMat = new THREE.MeshStandardMaterial({color: '#f8fafc', roughness: 0.75});
    const tractorGreenMat = new THREE.MeshStandardMaterial({color: '#16a34a', roughness: 0.45});
    const siloMetalMat = new THREE.MeshStandardMaterial({color: '#cbd5e1', roughness: 0.4, metalness: 0.45});
    const leafMat = new THREE.MeshStandardMaterial({color: '#15803d', roughness: 0.85, flatShading: true});
    const tireMat = new THREE.MeshStandardMaterial({color: '#18181b', roughness: 0.9});
    disposables.push(cropMat, hayMat, woodMat, barnRedMat, whiteMat, tractorGreenMat, siloMetalMat, leafMat, tireMat);
    // Kit textures: planks / shingles / barn door / greenhouse / crates / barrels
    const barnPlankTex = plankTexture('#dc2626', 'rgba(69,10,10,0.85)', 256);
    const barnPlankMat = new THREE.MeshStandardMaterial({map: barnPlankTex, roughness: 0.78});
    const whitePlankTex = plankTexture('#f8fafc', 'rgba(100,116,139,0.7)', 256);
    const whitePlankMat = new THREE.MeshStandardMaterial({map: whitePlankTex, roughness: 0.8});
    const woodPlankTex = plankTexture('#92400e', 'rgba(40,18,4,0.85)', 256);
    const woodPlankMat = new THREE.MeshStandardMaterial({map: woodPlankTex, roughness: 0.86});
    const shingleTexFarm = shingleTexture('#57534e', '#292524', 256);
    const shingleMatFarm = new THREE.MeshStandardMaterial({map: shingleTexFarm, roughness: 0.88});
    const tileTexFarm = roofTileTexture('#dc2626', '#7f1d1d', 256);
    const tileMatFarm = new THREE.MeshStandardMaterial({map: tileTexFarm, roughness: 0.84});
    const barnDoorTex = barnDoorTexture(256);
    const barnDoorMat = new THREE.MeshStandardMaterial({map: barnDoorTex, roughness: 0.75});
    const farmDoorTex = doorTexture('#166534', 256);
    const farmDoorMat = new THREE.MeshStandardMaterial({map: farmDoorTex, roughness: 0.72});
    const greenhouseTex = greenhouseTexture(256);
    const greenhouseMat = new THREE.MeshStandardMaterial({map: greenhouseTex, roughness: 0.15, metalness: 0.25, transparent: true, opacity: 0.88, side: THREE.DoubleSide});
    const crateTexFarm = crateTexture(256);
    const crateMatFarm = new THREE.MeshStandardMaterial({map: crateTexFarm, roughness: 0.86});
    const barrelTexFarm = barrelTexture(256);
    const barrelMatFarm = new THREE.MeshStandardMaterial({map: barrelTexFarm, roughness: 0.84});
    disposables.push(barnPlankTex, barnPlankMat, whitePlankTex, whitePlankMat, woodPlankTex, woodPlankMat, shingleTexFarm, shingleMatFarm,
      tileTexFarm, tileMatFarm, barnDoorTex, barnDoorMat, farmDoorTex, farmDoorMat, greenhouseTex, greenhouseMat, crateTexFarm, crateMatFarm, barrelTexFarm, barrelMatFarm);

    // EF0: Crop bundles & Hay bales (instanced)
    createInstancedScatter(roundedBox(1.5, 1.35, 1.5, 0.4), cropMat, 55, 'crop', 0, 4, 9, 1.3, 1.4, '#eab308', () => ({
      x: (rng() - 0.5) * 320,
      z: (rng() - 0.5) * 320,
      sc: 1.4 + rng() * 0.6,
      rotY: rng() * 6.28,
    }));
    const hayGeo = new THREE.CylinderGeometry(1.1, 1.1, 1.8, 10);
    hayGeo.rotateZ(Math.PI / 2);
    hayGeo.translate(0, 1.1, 0);
    disposables.push(hayGeo);
    createInstancedScatter(hayGeo, hayMat, 30, 'hayBale', 0, 6, 12, 1.5, 2.2, '#facc15', () => ({
      x: (rng() - 0.5) * 300,
      z: (rng() - 0.5) * 300,
      sc: 1,
      rotY: rng() * 6.28,
    }));

    // EF1: Fences & Trees
    for (let i = 0; i < 20; i++) {
      const x = (rng() - 0.5) * 290;
      const z = (rng() - 0.5) * 290;
      const fg = new THREE.Group();
      const rail = new THREE.Mesh(roundedBoxCentered(6.5, 0.26, 0.22, 0.08), woodPlankMat); rail.position.set(0, 1.15, 0); fg.add(rail);
      const rail2 = new THREE.Mesh(roundedBoxCentered(6.5, 0.26, 0.22, 0.08), woodPlankMat); rail2.position.set(0, 0.6, 0); fg.add(rail2);
      [-2.8, 0, 2.8].forEach((px) => {
        const p = new THREE.Mesh(taperedBox(0.38, 0.38, 0.26, 0.26, 1.7), woodPlankMat); p.position.set(px, 0, 0); fg.add(p);
        const capP = new THREE.Mesh(taperedBox(0.5, 0.5, 0.1, 0.1, 0.3), woodPlankMat); capP.position.set(px, 1.7, 0); fg.add(capP);
      });
      const ry = rng() > 0.5 ? 0 : Math.PI / 2;
      fg.position.set(x, 0, z); fg.rotation.y = ry; root.add(fg);
      registerProp(fg, 'fence', 1, 9, 15, 2.4, 1.7, x, z, '#92400e', {rotY: ry});
    }
    for (let i = 0; i < 28; i++) {
      const x = (rng() - 0.5) * 330;
      const z = (rng() - 0.5) * 330;
      const g = new THREE.Group();
      const tr = new THREE.Mesh(taperedCylinder(0.55, 0.32, 3.6, 8), woodMat); g.add(tr);
      const cn = new THREE.Mesh(unitSphereGeo, leafMat); cn.position.y = 5.0; cn.scale.setScalar(4.8); g.add(cn);
      const cn2 = new THREE.Mesh(unitSphereGeo, leafMat); cn2.position.set(1.3, 6.1, 0.7); cn2.scale.setScalar(3.1); g.add(cn2);
      const appleMat = new THREE.MeshStandardMaterial({color: '#ef4444', roughness: 0.5});
      disposables.push(appleMat);
      [[1.6, 4.6, 1.4], [-1.5, 5.4, 1.2], [0.4, 4.2, -1.8], [-1.2, 6.0, -1.0]].forEach(([ax, ay, az]) => {
        const ap = new THREE.Mesh(unitSphereGeo, appleMat); ap.position.set(ax, ay, az); ap.scale.setScalar(0.5); g.add(ap);
      });
      g.position.set(x, 0, z); root.add(g);
      registerProp(g, 'tree', 1, 13, 20, 2.5, 6.8, x, z, '#15803d');
    }

    // EF2: Tractors driving slowly along the dirt loop
    const tractorGlassMat = new THREE.MeshStandardMaterial({color: '#0f172a', roughness: 0.18, metalness: 0.6});
    const tractorLightMat = new THREE.MeshBasicMaterial({color: '#fef3c7'});
    disposables.push(tractorGlassMat, tractorLightMat);
    for (let i = 0; i < 10; i++) {
      const tg = new THREE.Group();
      const body = new THREE.Mesh(roundedBox(2.4, 1.4, 4.0, 0.28), tractorGreenMat); body.position.set(0, 0.85, 0); body.castShadow = true; tg.add(body);
      const hood = new THREE.Mesh(taperedBox(1.9, 1.5, 1.55, 1.1, 0.62), tractorGreenMat); hood.position.set(0, 1.85, -1.45); tg.add(hood);
      const grilleT = new THREE.Mesh(roundedBoxCentered(1.5, 0.7, 0.16, 0.06), tireMat); grilleT.position.set(0, 1.35, -2.12); tg.add(grilleT);
      const cab = new THREE.Mesh(roundedBox(2.0, 1.5, 1.9, 0.22), whiteMat); cab.position.set(0, 2.25, 0.6); tg.add(cab);
      const cabGlass = new THREE.Mesh(taperedBox(2.06, 1.96, 1.8, 1.7, 0.85), tractorGlassMat); cabGlass.position.set(0, 2.45, 0.6); tg.add(cabGlass);
      const cabRoof = new THREE.Mesh(roundedBox(2.25, 0.22, 2.15, 0.09), tractorGreenMat); cabRoof.position.set(0, 3.72, 0.6); tg.add(cabRoof);
      [-1.32, 1.32].forEach((fx) => {
        const fender = new THREE.Mesh(awningGeo(0.55, 1.9, 0.7), tractorGreenMat);
        fender.position.set(fx, 2.15, 1.1);
        fender.rotation.y = Math.PI / 2;
        tg.add(fender);
      });
      const exhaust = new THREE.Mesh(unitCylGeo, tireMat); exhaust.position.set(0.75, 2.0, -1.4); exhaust.scale.set(0.16, 1.5, 0.16); tg.add(exhaust);
      [-0.62, 0.62].forEach((lx) => {
        const hl = new THREE.Mesh(unitSphereGeo, tractorLightMat); hl.position.set(lx, 1.45, -2.05); hl.scale.setScalar(0.42); tg.add(hl);
      });
      [[-1.3, 1.1, 0.95], [1.3, 1.1, 0.95], [-1.15, -1.35, 0.55], [1.15, -1.35, 0.55]].forEach(([wx, wz, r]) => {
        const w = new THREE.Mesh(unitWheelGeo, tireMat); w.position.set(wx, r, wz); w.scale.set(r, 0.48, r); tg.add(w);
        const hub = new THREE.Mesh(unitWheelGeo, whiteMat); hub.position.set(wx, r, wz); hub.scale.set(r * 0.45, 0.52, r * 0.45); tg.add(hub);
      });
      const axis: 'x' | 'z' = i % 2 === 0 ? 'x' : 'z';
      const dir: 1 | -1 = i % 4 < 2 ? 1 : -1;
      const lanePos = dir === 1 ? 120 : -120;
      const along = (rng() - 0.5) * 240;
      const x = axis === 'x' ? along : lanePos;
      const z = axis === 'x' ? lanePos : along;
      tg.position.set(x, 0, z);
      tg.rotation.y = axis === 'x' ? (dir === 1 ? -Math.PI / 2 : Math.PI / 2) : (dir === 1 ? Math.PI : 0);
      root.add(tg);
      const pr = registerProp(tg, 'tractor', 2, 24, 38, 3.0, 3.8, x, z, '#16a34a', {rotY: tg.rotation.y});
      drivingCars.push({mesh: tg, axis, lanePos, pos: along, dir, speed: 9.5, active: true, propRef: pr});
    }

    // EF3: Windmills (rotating blades!) & Farmhouses
    const windmillSpots: [number, number][] = [[-72, -62], [72, -62], [-72, 62], [72, 62]];
    windmillSpots.forEach(([x, z]) => {
      const wg = new THREE.Group();
      const tower = new THREE.Mesh(taperedCylinder(4.1, 2.3, 19, 12), whitePlankMat); tower.castShadow = true; wg.add(tower);
      const towerBase = new THREE.Mesh(taperedCylinder(4.9, 4.3, 1.6, 12), woodPlankMat); wg.add(towerBase);
      const towerCap = new THREE.Mesh(hipRoof(6.4, 2.6, 6.4, 0.3), shingleMatFarm); towerCap.position.y = 18.6; wg.add(towerCap);
      [5.5, 11.5].forEach((ry) => {
        const ring = new THREE.Mesh(collarGeo(4.1 - ry * 0.095, 0.18), barnRedMat); ring.position.y = ry; wg.add(ring);
      });
      const hub = new THREE.Group();
      hub.position.set(0, 16.5, -2.2);
      for (let b = 0; b < 4; b++) {
        const blade = new THREE.Group();
        blade.rotation.z = (b * Math.PI) / 2;
        const spar = new THREE.Mesh(centeredBoxGeo, woodMat);
        spar.scale.set(0.5, 13, 0.3);
        blade.add(spar);
        const sail = new THREE.Mesh(centeredBoxGeo, whiteMat);
        sail.position.set(0.85, 3.4, 0);
        sail.scale.set(1.5, 5.6, 0.16);
        blade.add(sail);
        hub.add(blade);
      }
      const hubCap = new THREE.Mesh(unitSphereGeo, barnRedMat);
      hubCap.scale.setScalar(1.3);
      hub.add(hubCap);
      wg.add(hub);
      const tail = new THREE.Mesh(centeredBoxGeo, whiteMat);
      tail.position.set(0, 16.5, 3.4);
      tail.scale.set(2.2, 2.6, 0.3);
      wg.add(tail);
      const door = new THREE.Mesh(centeredBoxGeo, woodMat);
      door.position.set(0, 2.4, -3.4);
      door.scale.set(2.0, 4.8, 0.3);
      wg.add(door);
      animatedRotors.push(hub);
      wg.position.set(x, 0, z); root.add(wg);
      registerProp(wg, 'windmill', 3, 52, 90, 5.2, 20, x, z, '#f8fafc', {isSolid: true, halfW: 3.8, halfD: 3.8});
    });

    const houseSpots: [number, number][] = [[-150, -60], [150, -60], [-150, 60], [150, 60], [0, -155], [0, 155]];
    houseSpots.forEach(([x, z]) => {
      const hg = new THREE.Group();
      const b = new THREE.Mesh(unitBoxGeo, whitePlankMat); b.scale.set(11, 8, 9); b.castShadow = true; hg.add(b);
      const hBase = new THREE.Mesh(taperedBox(11.9, 9.9, 11.4, 9.4, 1.1), woodPlankMat); hg.add(hBase);
      const r = new THREE.Mesh(prismRoof(12.8, 5.2, 10.8), tileMatFarm); r.position.y = 8; r.castShadow = true; hg.add(r);
      const ridgeF = new THREE.Mesh(roundedBoxCentered(0.55, 0.45, 10.9, 0.16), barnRedMat); ridgeF.position.y = 13.15; hg.add(ridgeF);
      const chimF = new THREE.Mesh(roundedBox(1.4, 3.0, 1.4, 0.2), barnRedMat); chimF.position.set(2.6, 10.2, -1.2); hg.add(chimF);
      const doorF = new THREE.Mesh(centeredBoxGeo, farmDoorMat); doorF.position.set(-1.6, 2.3, -4.59); doorF.scale.set(2.1, 4.2, 0.18); hg.add(doorF);
      const porchF = new THREE.Mesh(awningGeo(4.2, 2.0, 0.9), shingleMatFarm); porchF.position.set(-1.6, 4.7, -4.5); hg.add(porchF);
      [-4.2, 1.2, 3.8].forEach((wx) => {
        const winF = new THREE.Mesh(centeredBoxGeo, tractorGlassMat); winF.position.set(wx, 4.6, -4.58); winF.scale.set(1.7, 1.7, 0.16); hg.add(winF);
        const sillF = new THREE.Mesh(roundedBoxCentered(2.0, 0.22, 0.3, 0.07), whiteMat); sillF.position.set(wx, 3.65, -4.62); hg.add(sillF);
      });
      hg.position.set(x, 0, z); root.add(hg);
      registerProp(hg, 'farmhouse', 3, 46, 80, 6.2, 13, x, z, '#dc2626', {isSolid: true, halfW: 5.5, halfD: 4.5});
    });

    // EF4+: Big Red Barns & Tall Grain Silos
    const barnSpots: [number, number][] = [[-45, -18], [45, -18], [-45, 18], [45, 18]];
    barnSpots.forEach(([x, z], i) => {
      if (i % 2 === 0) {
        const bg = new THREE.Group();
        const b = new THREE.Mesh(unitBoxGeo, barnPlankMat); b.scale.set(14, 12, 11); b.castShadow = true; bg.add(b);
        const bBase = new THREE.Mesh(taperedBox(15.0, 12.0, 14.4, 11.4, 1.2), woodPlankMat); bg.add(bBase);
        const roof = new THREE.Mesh(gambrelRoof(15.8, 6.2, 12.8), shingleMatFarm); roof.position.y = 12; roof.castShadow = true; bg.add(roof);
        const ridgeB = new THREE.Mesh(roundedBoxCentered(0.6, 0.5, 12.9, 0.18), whiteMat); ridgeB.position.y = 18.15; bg.add(ridgeB);
        const cupola = new THREE.Mesh(taperedBox(2.2, 2.2, 1.8, 1.8, 1.6), whitePlankMat); cupola.position.set(0, 18.2, 0); bg.add(cupola);
        const cupolaRoof = new THREE.Mesh(hipRoof(3.0, 1.5, 3.0, 0.25), barnRedMat); cupolaRoof.position.set(0, 19.8, 0); bg.add(cupolaRoof);
        // white trim: corner boards, eave line, big X-braced door, loft window
        [[-6.9, -5.4], [6.9, -5.4], [-6.9, 5.4], [6.9, 5.4]].forEach(([cx, cz]) => {
          const trim = new THREE.Mesh(unitBoxGeo, whiteMat); trim.position.set(cx, 0, cz); trim.scale.set(0.5, 12, 0.5); bg.add(trim);
        });
        const eave = new THREE.Mesh(centeredBoxGeo, whiteMat); eave.position.set(0, 12, 0); eave.scale.set(14.6, 0.5, 11.6); bg.add(eave);
        const doorFrame = new THREE.Mesh(centeredBoxGeo, whiteMat); doorFrame.position.set(0, 4.2, -5.6); doorFrame.scale.set(6.4, 8.4, 0.3); bg.add(doorFrame);
        const doorPanel = new THREE.Mesh(centeredBoxGeo, barnDoorMat); doorPanel.position.set(0, 4.2, -5.75); doorPanel.scale.set(5.6, 7.6, 0.3); bg.add(doorPanel);
        [-0.7, 0.7].forEach((rz) => {
          const brace = new THREE.Mesh(centeredBoxGeo, whiteMat);
          brace.position.set(0, 4.2, -5.95);
          brace.rotation.z = rz;
          brace.scale.set(0.55, 8.6, 0.2);
          bg.add(brace);
        });
        const loft = new THREE.Mesh(centeredBoxGeo, whiteMat); loft.position.set(0, 10.2, -5.6); loft.scale.set(2.4, 2.2, 0.3); bg.add(loft);
        bg.position.set(x, 0, z); root.add(bg);
        registerProp(bg, 'barn', 4, 92, 155, 7.8, 18, x, z, '#dc2626', {isSolid: true, halfW: 7, halfD: 5.5});
      } else {
        const sg = new THREE.Group();
        const cyl = new THREE.Mesh(taperedCylinder(4.95, 4.55, 22, 18), siloMetalMat); cyl.castShadow = true; sg.add(cyl);
        const siloBase = new THREE.Mesh(taperedCylinder(5.7, 5.15, 1.5, 18), woodPlankMat); sg.add(siloBase);
        // horizontal banding + ladder + top hatch
        for (let bandY = 3.4; bandY < 22; bandY += 3.7) {
          const band = new THREE.Mesh(unitCylGeo, whiteMat); band.position.y = bandY; band.scale.set(9.7, 0.35, 9.7); sg.add(band);
        }
        const ladder = new THREE.Mesh(centeredBoxGeo, woodMat); ladder.position.set(0, 11, -4.85); ladder.scale.set(0.9, 22, 0.25); sg.add(ladder);
        const cap = new THREE.Mesh(domeGeo(4.7, 18, 10), barnRedMat); cap.position.y = 22; cap.scale.set(1, 0.72, 1); sg.add(cap);
        const capRing = new THREE.Mesh(collarGeo(4.68, 0.3), whiteMat); capRing.position.y = 22.05; sg.add(capRing);
        const hatch = new THREE.Mesh(unitCylGeo, whiteMat); hatch.position.y = 27.4; hatch.scale.set(2.2, 1.2, 2.2); sg.add(hatch);
        sg.position.set(x, 0, z); root.add(sg);
        registerProp(sg, 'silo', 4, 98, 165, 5.2, 25, x, z, '#cbd5e1', {isSolid: true, halfW: 4.8, halfD: 4.8});
      }
    });
    // Greenhouses: sloped glass prism roofs on low plank walls (EF2)
    [[-118, -18], [118, 18], [0, -118]].forEach(([x, z], gi) => {
      const gg = new THREE.Group();
      const walls = new THREE.Mesh(unitBoxGeo, whitePlankMat); walls.scale.set(12, 3.2, 8); walls.castShadow = true; gg.add(walls);
      const glassRoof = new THREE.Mesh(prismRoof(13, 4.6, 9), greenhouseMat); glassRoof.position.y = 3.2; gg.add(glassRoof);
      const ridgeG = new THREE.Mesh(roundedBoxCentered(0.45, 0.4, 9.1, 0.14), whiteMat); ridgeG.position.y = 7.75; gg.add(ridgeG);
      const doorG = new THREE.Mesh(centeredBoxGeo, farmDoorMat); doorG.position.set(0, 1.7, -4.09); doorG.scale.set(2.0, 3.0, 0.16); gg.add(doorG);
      const cropRow = new THREE.Mesh(roundedBox(9.5, 1.1, 5.5, 0.4), leafMat); cropRow.position.y = 3.1; gg.add(cropRow);
      gg.position.set(x, 0, z); gg.rotation.y = gi * 0.5; root.add(gg);
      registerProp(gg, 'farmhouse', 2, 30, 52, 6.4, 7.8, x, z, '#a5f3fc', {isSolid: true, halfW: 6, halfD: 4, rotY: gi * 0.5});
    });
    // Farm crates & barrels near barns
    createInstancedScatter(chamferedBox(1.8, 1.8, 1.8, 0.12), crateMatFarm, 20, 'crop', 0, 6, 11, 1.5, 1.8, '#d97706', () => {
      const spots: [number, number][] = [[-58, -30], [58, 30], [-58, 30], [58, -30]];
      const [px, pz] = spots[Math.floor(rng() * spots.length)];
      return {x: px + (rng() - 0.5) * 16, z: pz + (rng() - 0.5) * 16, sc: 0.9 + rng() * 0.4, rotY: rng() * 6.28};
    });
    createInstancedScatter(barrelGeo(0.9, 2.0), barrelMatFarm, 16, 'crop', 0, 7, 12, 1.3, 2.0, '#b45309', () => {
      const spots: [number, number][] = [[-34, -30], [34, 30], [-34, 30], [34, -30]];
      const [px, pz] = spots[Math.floor(rng() * spots.length)];
      return {x: px + (rng() - 0.5) * 14, z: pz + (rng() - 0.5) * 14, sc: 1, rotY: rng() * 6.28};
    });

    // Farm detail pass: scarecrows, crop tuft rows, pond reeds, water troughs
    const strawMat = new THREE.MeshStandardMaterial({color: '#fde68a', roughness: 0.9});
    const shirtMat = new THREE.MeshStandardMaterial({color: '#3b82f6', roughness: 0.8});
    const reedMat = new THREE.MeshStandardMaterial({color: '#16a34a', roughness: 0.85, flatShading: true});
    disposables.push(strawMat, shirtMat, reedMat);
    [[-110, -110], [110, -110], [-110, 110], [110, 110], [0, -88], [0, 88]].forEach(([x, z]) => {
      const sc = new THREE.Group();
      const post = new THREE.Mesh(unitCylGeo, woodMat); post.scale.set(0.3, 4.6, 0.3); sc.add(post);
      const arms = new THREE.Mesh(centeredBoxGeo, woodMat); arms.position.y = 3.6; arms.scale.set(3.6, 0.28, 0.28); sc.add(arms);
      const shirt = new THREE.Mesh(unitBoxGeo, shirtMat); shirt.position.y = 2.6; shirt.scale.set(1.5, 1.7, 0.7); sc.add(shirt);
      const head = new THREE.Mesh(unitSphereGeo, strawMat); head.position.y = 4.5; head.scale.setScalar(1.15); sc.add(head);
      const hat = new THREE.Mesh(unitConeGeo, strawMat); hat.position.y = 5.0; hat.scale.set(1.9, 0.9, 1.9); sc.add(hat);
      sc.position.set(x, 0, z); sc.rotation.y = rng() * 6.28; root.add(sc);
      registerProp(sc, 'crop', 1, 10, 16, 1.6, 5.4, x, z, '#3b82f6');
    });
    const tuftGeo = new THREE.ConeGeometry(0.5, 1.6, 5);
    tuftGeo.translate(0, 0.8, 0);
    disposables.push(tuftGeo);
    createInstancedScatter(tuftGeo, reedMat, 160, 'crop', 0, 3, 6, 0.9, 1.6, '#16a34a', () => {
      const plots: [number, number][] = [[-120, -120], [120, -120], [-120, 120], [120, 120], [-128, 0], [128, 0]];
      const [px, pz] = plots[Math.floor(rng() * plots.length)];
      return {x: px + (rng() - 0.5) * 84, z: pz + (rng() - 0.5) * 72, sc: 0.9 + rng() * 0.7, rotY: rng() * 6.28};
    });
    // 3D reeds + lily pads at the two ground-texture ponds (world coords of texture ponds)
    [[0, 106], [0, -106]].forEach(([cx, cz]) => {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const rx = cx + Math.cos(a) * 30;
        const rz = cz + Math.sin(a) * 19;
        const reed = new THREE.Mesh(unitConeGeo, reedMat);
        reed.position.set(rx, 0, rz);
        reed.scale.set(0.5, 3.4 + (i % 3), 0.5);
        root.add(reed);
      }
      const lily = new THREE.Mesh(unitCylGeo, reedMat);
      lily.position.set(cx + 8, 0.06, cz + 4);
      lily.scale.set(3.4, 0.12, 3.4);
      root.add(lily);
    });
    [[-30, -150], [30, 150], [-150, 30], [150, -30]].forEach(([x, z]) => {
      const tr = new THREE.Group();
      const tub = new THREE.Mesh(taperedBox(5.2, 2.2, 4.7, 1.9, 1.3), woodPlankMat); tr.add(tub);
      const tubRim = new THREE.Mesh(roundedBox(5.45, 0.28, 2.45, 0.1), woodPlankMat); tubRim.position.y = 1.25; tr.add(tubRim);
      const water = new THREE.Mesh(centeredBoxGeo, new THREE.MeshStandardMaterial({color: '#38bdf8', roughness: 0.25, metalness: 0.2}));
      water.position.y = 1.25; water.scale.set(4.8, 0.15, 1.8); tr.add(water);
      disposables.push(water.material as THREE.Material);
      tr.position.set(x, 0, z); root.add(tr);
      registerProp(tr, 'fence', 1, 12, 19, 2.6, 1.5, x, z, '#92400e');
    });
    // Round-3 farm scatter: pumpkins + milk cans near fields and barns
    const pumpkinGeo = new THREE.IcosahedronGeometry(0.72, 1);
    pumpkinGeo.scale(1, 0.72, 1);
    pumpkinGeo.translate(0, 0.5, 0);
    const pumpkinMat = new THREE.MeshStandardMaterial({color: '#f97316', roughness: 0.6, flatShading: true});
    disposables.push(pumpkinGeo, pumpkinMat);
    createInstancedScatter(pumpkinGeo, pumpkinMat, 28, 'crop', 0, 4, 9, 1.1, 1.0, '#f97316', () => {
      const plots: [number, number][] = [[-110, -110], [110, -110], [-110, 110], [110, 110], [-110, 0], [110, 0]];
      const [px, pz] = plots[Math.floor(rng() * plots.length)];
      return {x: px + (rng() - 0.5) * 46, z: pz + (rng() - 0.5) * 40, sc: 0.8 + rng() * 0.6, rotY: rng() * 6.28};
    });
    const milkCanGeo = new THREE.CylinderGeometry(0.42, 0.55, 1.35, 9);
    milkCanGeo.translate(0, 0.67, 0);
    const milkCanMat = new THREE.MeshStandardMaterial({color: '#cbd5e1', roughness: 0.35, metalness: 0.65});
    disposables.push(milkCanGeo, milkCanMat);
    createInstancedScatter(milkCanGeo, milkCanMat, 14, 'crop', 0, 5, 10, 0.95, 1.35, '#cbd5e1', () => {
      const spots: [number, number][] = [[-45, -30], [45, -30], [-45, 30], [45, 30], [0, -118], [0, 118]];
      const [px, pz] = spots[Math.floor(rng() * spots.length)];
      return {x: px + (rng() - 0.5) * 14, z: pz + (rng() - 0.5) * 14, sc: 1, rotY: rng() * 6.28};
    });
  } else if (mapId === 'island') {
    // --- ISLAND WORLD: volcano centerpiece, beach umbrellas, palms, boats, huts, lighthouse ---
    const sandMat = new THREE.MeshStandardMaterial({color: '#fbbf24', roughness: 0.9});
    const palmTrunkMat = new THREE.MeshStandardMaterial({color: '#92400e', roughness: 0.9});
    const palmLeafMat = new THREE.MeshStandardMaterial({color: '#16a34a', roughness: 0.82, flatShading: true});
    const coralMat = new THREE.MeshStandardMaterial({color: '#fb7185', roughness: 0.78, flatShading: true});
    const hutMat = new THREE.MeshStandardMaterial({color: '#fde68a', roughness: 0.86});
    const thatchMat = new THREE.MeshStandardMaterial({color: '#b45309', roughness: 0.92});
    const whiteMat = new THREE.MeshStandardMaterial({color: '#f8fafc', roughness: 0.7});
    const redMat = new THREE.MeshStandardMaterial({color: '#ef4444', roughness: 0.6});
    const volcanoMat = new THREE.MeshStandardMaterial({color: '#44403c', roughness: 0.92, flatShading: true});
    const lavaMat = new THREE.MeshBasicMaterial({color: '#f97316'});
    disposables.push(sandMat, palmTrunkMat, palmLeafMat, coralMat, hutMat, thatchMat, whiteMat, redMat, volcanoMat, lavaMat);
    const thatchTex = thatchTexture(256);
    const thatchTexMat = new THREE.MeshStandardMaterial({map: thatchTex, roughness: 0.94});
    const hutPlankTex = plankTexture('#fde68a', 'rgba(146,64,14,0.8)', 256);
    const hutPlankMat = new THREE.MeshStandardMaterial({map: hutPlankTex, roughness: 0.86});
    const hullTex = plankTexture('#f8fafc', 'rgba(100,116,139,0.65)', 256);
    const hullMat = new THREE.MeshStandardMaterial({map: hullTex, roughness: 0.68});
    const signTexIsl = shopSignTexture('#0891b2', 256);
    const signMatIsl = new THREE.MeshStandardMaterial({map: signTexIsl, roughness: 0.6});
    const awningTexIsl = awningStripeTexture('#f59e0b', '#f8fafc', 256);
    const awningMatIsl = new THREE.MeshStandardMaterial({map: awningTexIsl, roughness: 0.78, side: THREE.DoubleSide});
    const rockMatIsl = new THREE.MeshStandardMaterial({color: '#78716c', roughness: 0.92, flatShading: true});
    disposables.push(thatchTex, thatchTexMat, hutPlankTex, hutPlankMat, hullTex, hullMat, signTexIsl, signMatIsl, awningTexIsl, awningMatIsl, rockMatIsl);

    // EF0: Coral rocks & Beach umbrellas
    createInstancedScatter(unitSphereGeo, coralMat, 36, 'coral', 0, 5, 10, 1.5, 1.5, '#fb7185', () => {
      const a = rng() * 6.28, r = 48 + rng() * 126;
      return {x: Math.cos(a) * r, z: Math.sin(a) * r, sc: 1.8 + rng() * 1.4, rotY: rng() * 6.28};
    });
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * 6.28 + rng() * 0.2;
      const r = 135 + rng() * 34;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const ug = new THREE.Group();
      const pole = new THREE.Mesh(taperedCylinder(0.13, 0.08, 3.6, 8), whiteMat); ug.add(pole);
      const canopyGeoU = new THREE.ConeGeometry(2.5, 1.25, 12);
      disposables.push(canopyGeoU);
      const top = new THREE.Mesh(canopyGeoU, i % 2 === 0 ? redMat : new THREE.MeshStandardMaterial({color: '#06b6d4'}),);
      top.position.y = 3.55; top.rotation.z = 0.14; ug.add(top);
      const finial = new THREE.Mesh(unitSphereGeo, whiteMat); finial.position.set(0.35, 4.3, 0); finial.scale.setScalar(0.32); ug.add(finial);
      const towel = new THREE.Mesh(roundedBox(2.6, 0.14, 1.5, 0.06), i % 2 === 0 ? awningMatIsl : redMat);
      towel.position.set(1.4, 0.02, 1.2); towel.rotation.y = rng() * 3; ug.add(towel);
      ug.position.set(x, 0, z); root.add(ug);
      registerProp(ug, 'umbrella', 0, 5, 11, 1.8, 4.0, x, z, i % 2 === 0 ? '#ef4444' : '#06b6d4');
    }

    // Round-3 beach scatter: colorful beach balls + extra shells on the sand ring
    const beachBallGeo = new THREE.IcosahedronGeometry(0.62, 1);
    beachBallGeo.translate(0, 0.6, 0);
    disposables.push(beachBallGeo);
    ['#ef4444', '#facc15', '#38bdf8'].forEach((hex) => {
      const ballMat = new THREE.MeshStandardMaterial({color: hex, roughness: 0.35, flatShading: true});
      disposables.push(ballMat);
      createInstancedScatter(beachBallGeo, ballMat, 9, 'coral', 0, 3, 8, 0.95, 1.1, hex, () => {
        const a = rng() * 6.28, r = 128 + rng() * 52;
        return {x: Math.cos(a) * r, z: Math.sin(a) * r, sc: 0.9 + rng() * 0.5, rotY: rng() * 6.28};
      });
    });
    const shellMat2 = new THREE.MeshStandardMaterial({color: '#fdf2f8', roughness: 0.6, flatShading: true});
    disposables.push(shellMat2);
    createInstancedScatter(unitSphereGeo, shellMat2, 30, 'coral', 0, 2, 5, 0.7, 0.6, '#fdf2f8', () => {
      const a = rng() * 6.28, r = 120 + rng() * 62;
      return {x: Math.cos(a) * r, z: Math.sin(a) * r, sc: 0.5 + rng() * 0.4, rotY: rng() * 6.28};
    });

    // EF1: Palm trees with curved segmented trunks, drooping fronds, coconuts
    const coconutMat = new THREE.MeshStandardMaterial({color: '#65a30d', roughness: 0.8});
    disposables.push(coconutMat);
    for (let i = 0; i < 42; i++) {
      const a = rng() * 6.28, r = 45 + rng() * 115;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const pg = new THREE.Group();
      const lean = 0.16 + rng() * 0.22;
      const leanDir = rng() * 6.28;
      let tx = 0, tz = 0;
      for (let sgm = 0; sgm < 4; sgm++) {
        const seg = new THREE.Mesh(unitCylGeo, palmTrunkMat);
        seg.position.set(tx, sgm * 1.85, tz);
        seg.scale.set(0.72 - sgm * 0.07, 1.95, 0.72 - sgm * 0.07);
        seg.rotation.set(Math.cos(leanDir) * lean * sgm * 0.4, 0, Math.sin(leanDir) * lean * sgm * 0.4);
        seg.castShadow = true;
        pg.add(seg);
        tx += Math.sin(leanDir) * lean * 1.1;
        tz += Math.cos(leanDir) * lean * 1.1;
      }
      const topY = 7.4;
      for (let f = 0; f < 7; f++) {
        const frond = new THREE.Group();
        frond.position.set(tx, topY, tz);
        frond.rotation.y = (f / 7) * 6.28 + rng() * 0.3;
        const leaf = new THREE.Mesh(frondGeo(4.8, 1.15), palmLeafMat);
        leaf.rotation.z = -0.34;
        frond.add(leaf);
        const tip = new THREE.Mesh(frondGeo(2.0, 0.7), palmLeafMat);
        tip.position.set(4.15, -1.45, 0);
        tip.rotation.z = -0.95;
        frond.add(tip);
        pg.add(frond);
      }
      for (let cn = 0; cn < 3; cn++) {
        const nut = new THREE.Mesh(unitSphereGeo, coconutMat);
        nut.position.set(tx + Math.cos(cn * 2.1) * 0.55, topY - 0.55, tz + Math.sin(cn * 2.1) * 0.55);
        nut.scale.setScalar(0.62);
        pg.add(nut);
      }
      pg.position.set(x, 0, z); root.add(pg);
      registerProp(pg, 'palm', 1, 13, 20, 2.2, 7.6, x, z, '#16a34a');
    }
    // Shells + starfish scattered on the beach ring
    const shellMat = new THREE.MeshStandardMaterial({color: '#fda4af', roughness: 0.6, flatShading: true});
    const starMat = new THREE.MeshStandardMaterial({color: '#fb923c', roughness: 0.7, flatShading: true});
    disposables.push(shellMat, starMat);
    createInstancedScatter(unitSphereGeo, shellMat, 40, 'coral', 0, 3, 6, 0.8, 0.7, '#fda4af', () => {
      const a = rng() * 6.28, r = 140 + rng() * 44;
      return {x: Math.cos(a) * r, z: Math.sin(a) * r, sc: 0.7 + rng() * 0.5, rotY: rng() * 6.28};
    });
    createInstancedScatter(unitConeGeo, starMat, 26, 'coral', 0, 3, 6, 0.9, 0.5, '#fb923c', () => {
      const a = rng() * 6.28, r = 138 + rng() * 46;
      return {x: Math.cos(a) * r, z: Math.sin(a) * r, sc: 0.8 + rng() * 0.5, rotY: rng() * 6.28};
    });

    // EF1/2: Boats bobbing at beach rim
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.28;
      const r = 172;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const bg = new THREE.Group();
      const hull = new THREE.Mesh(taperedBox(2.0, 4.2, 2.6, 5.2, 1.25), hullMat); bg.add(hull);
      const keel = new THREE.Mesh(taperedBox(0.5, 3.6, 0.9, 4.4, 0.5), redMat); keel.position.y = -0.35; bg.add(keel);
      const cabinB = new THREE.Mesh(roundedBox(1.7, 0.9, 1.8, 0.2), whiteMat); cabinB.position.set(0, 1.2, 0.9); bg.add(cabinB);
      const hullStripe = new THREE.Mesh(centeredBoxGeo, redMat); hullStripe.position.y = 1.05; hullStripe.scale.set(2.7, 0.35, 5.3); bg.add(hullStripe);
      const bow = new THREE.Mesh(unitConeGeo, whiteMat); bow.position.set(0, 0.4, -3.1); bow.rotation.x = -Math.PI / 2; bow.scale.set(2.4, 1.6, 1.1); bg.add(bow);
      const mast = new THREE.Mesh(unitCylGeo, palmTrunkMat); mast.position.y = 1.0; mast.scale.set(0.16, 5.6, 0.16); bg.add(mast);
      const sail = new THREE.Mesh(unitConeGeo, whiteMat); sail.position.set(0.1, 2.2, 0.5); sail.scale.set(0.25, 4.4, 3.0); bg.add(sail);
      const jib = new THREE.Mesh(unitConeGeo, redMat); jib.position.set(-0.1, 2.0, -1.3); jib.scale.set(0.22, 3.4, 1.9); bg.add(jib);
      bg.position.set(x, 0, z); bg.rotation.y = a; root.add(bg);
      bobbingProps.push({mesh: bg, baseY: 0, phase: i * 0.7});
      registerProp(bg, 'boat', 2, 20, 34, 2.8, 5.0, x, z, '#f8fafc', {rotY: a});
    }

    // EF2: Beach huts
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * 6.28 + 0.12;
      const r = 82 + (i % 2) * 32;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const hg = new THREE.Group();
      const body = new THREE.Mesh(unitBoxGeo, hutPlankMat); body.scale.set(7.5, 6.2, 7.5); body.castShadow = true; hg.add(body);
      const roof = new THREE.Mesh(hipRoof(10.6, 4.6, 10.6, 0.35), thatchTexMat); roof.position.y = 6.2; roof.castShadow = true; hg.add(roof);
      const roofRidge = new THREE.Mesh(roundedBoxCentered(3.9, 0.45, 0.6, 0.16), thatchMat); roofRidge.position.y = 10.75; hg.add(roofRidge);
      [[-3.2, -3.2], [3.2, -3.2], [-3.2, 3.2], [3.2, 3.2]].forEach(([sx, sz]) => {
        const stilt = new THREE.Mesh(taperedCylinder(0.32, 0.24, 1.1, 8), palmTrunkMat);
        stilt.position.set(sx, -0.55, sz);
        hg.add(stilt);
      });
      const hutAwning = new THREE.Mesh(awningGeo(3.6, 1.8, 0.8), awningMatIsl); hutAwning.position.set(0, 5.0, -3.75); hg.add(hutAwning);
      const hutSign = new THREE.Mesh(roundedBoxCentered(2.6, 1.1, 0.25, 0.09), signMatIsl); hutSign.position.set(2.2, 5.2, -3.85); hg.add(hutSign);
      const deck = new THREE.Mesh(centeredBoxGeo, palmTrunkMat); deck.position.y = 0.45; deck.scale.set(8.8, 0.9, 8.8); hg.add(deck);
      const door = new THREE.Mesh(centeredBoxGeo, palmTrunkMat); door.position.set(0, 3.0, -3.8); door.scale.set(2.0, 3.8, 0.25); hg.add(door);
      [-2.2, 2.2].forEach((wx) => {
        const win = new THREE.Mesh(centeredBoxGeo, lavaMat); win.position.set(wx, 3.9, -3.8); win.scale.set(1.3, 1.3, 0.2); hg.add(win);
      });
      hg.position.set(x, 0, z); root.add(hg);
      registerProp(hg, 'hut', 2, 26, 44, 4.8, 10.5, x, z, '#fde68a', {isSolid: true, halfW: 3.8, halfD: 3.8});
    }

    // EF3: Lighthouses with rotating beacon light
    [[-108, -92], [108, 92]].forEach(([x, z]) => {
      const lg = new THREE.Group();
      const lhBase = new THREE.Mesh(taperedCylinder(4.9, 4.15, 1.8, 16), rockMatIsl); lg.add(lhBase);
      const t1 = new THREE.Mesh(taperedCylinder(3.95, 3.5, 10, 16), whiteMat); t1.position.y = 1.2; t1.castShadow = true; lg.add(t1);
      const t2 = new THREE.Mesh(taperedCylinder(3.5, 3.05, 8, 16), redMat); t2.position.y = 11.2; lg.add(t2);
      const t3 = new THREE.Mesh(taperedCylinder(3.05, 2.65, 6, 16), whiteMat); t3.position.y = 19.2; lg.add(t3);
      [11.2, 19.2].forEach((ry) => {
        const ringL = new THREE.Mesh(collarGeo(ry < 15 ? 3.52 : 3.07, 0.2), redMat); ringL.position.y = ry; lg.add(ringL);
      });
      const lhDoor = new THREE.Mesh(centeredBoxGeo, palmTrunkMat); lhDoor.position.set(0, 3.4, -3.85); lhDoor.scale.set(1.7, 3.4, 0.2); lg.add(lhDoor);
      const lhWin = new THREE.Mesh(centeredBoxGeo, lavaMat); lhWin.position.set(0, 14.5, -3.25); lhWin.scale.set(1.1, 1.4, 0.18); lg.add(lhWin);
      const gallery = new THREE.Mesh(taperedCylinder(3.35, 3.35, 0.7, 16), redMat); gallery.position.y = 25.2; lg.add(gallery);
      const galleryRail = new THREE.Mesh(collarGeo(3.3, 0.12), whiteMat); galleryRail.position.y = 26.5; lg.add(galleryRail);
      const lampRoom = new THREE.Mesh(taperedCylinder(2.25, 2.25, 2.6, 12), whiteMat); lampRoom.position.y = 25.9; lg.add(lampRoom);
      const beacon = new THREE.Group();
      beacon.position.y = 27.2;
      const bulb = new THREE.Mesh(unitSphereGeo, lavaMat); bulb.scale.setScalar(3.0); beacon.add(bulb);
      const beamGeo = new THREE.ConeGeometry(4.6, 34, 12, 1, true);
      beamGeo.rotateX(-Math.PI / 2);
      beamGeo.translate(0, 0, -17);
      const beamMat = new THREE.MeshBasicMaterial({color: '#fef08a', transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false});
      disposables.push(beamGeo, beamMat);
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beacon.add(beam);
      const beam2 = new THREE.Mesh(beamGeo, beamMat);
      beam2.rotation.y = Math.PI;
      beacon.add(beam2);
      lg.add(beacon);
      const capRoof = new THREE.Mesh(new THREE.ConeGeometry(2.9, 2.6, 12), redMat); capRoof.position.y = 29.8; disposables.push(capRoof.geometry); lg.add(capRoof);
      animatedRotors.push(beacon);
      lg.position.set(x, 0, z); root.add(lg);
      registerProp(lg, 'lighthouse', 3, 58, 100, 5.0, 26, x, z, '#ef4444', {isSolid: true, halfW: 4.0, halfD: 4.0});
    });

    // EF4+: Central Volcano Centerpiece (dramatic, solid until EF4!)
    const vg = new THREE.Group();
    const cone = new THREE.Mesh(irregularCone(23.5, 34, 11, 26, 7), volcanoMat); cone.castShadow = true; vg.add(cone);
    const coneBase = new THREE.Mesh(irregularCone(27, 7, 23, 22, 3), volcanoMat); vg.add(coneBase);
    const crater = new THREE.Mesh(unitCylGeo, lavaMat); crater.position.y = 29; crater.scale.set(7.5, 2.0, 7.5); vg.add(crater);
    const craterRim = new THREE.Mesh(collarGeo(4.1, 1.15), volcanoMat); craterRim.position.y = 31.2; vg.add(craterRim);
    // glowing lava rivulets running down the cone slope + rising smoke puffs
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.4;
      const bottom = new THREE.Vector3(Math.cos(a) * 21.5, 1.2, Math.sin(a) * 21.5);
      const top = new THREE.Vector3(Math.cos(a) * 6.2, 27.5, Math.sin(a) * 6.2);
      const dir = top.clone().sub(bottom);
      const len = dir.length();
      const stream = new THREE.Mesh(unitCylGeo, lavaMat);
      stream.position.copy(bottom);
      stream.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      stream.scale.set(1.35, len, 1.35);
      vg.add(stream);
      const pool = new THREE.Mesh(unitCylGeo, lavaMat);
      pool.position.set(Math.cos(a) * 25, 0.15, Math.sin(a) * 25);
      pool.scale.set(5.5, 0.3, 5.5);
      vg.add(pool);
    }
    const smokeMat = new THREE.MeshStandardMaterial({color: '#e7e5e4', transparent: true, opacity: 0.75, roughness: 1});
    disposables.push(smokeMat);
    for (let i = 0; i < 4; i++) {
      const puff = new THREE.Mesh(unitSphereGeo, smokeMat);
      const py = 31 + i * 5.5;
      puff.position.set((i % 2 === 0 ? -1 : 1) * i * 2.2, py, (i % 3 - 1) * 2.4);
      puff.scale.setScalar(6 + i * 2.4);
      vg.add(puff);
      bobbingProps.push({mesh: puff, baseY: py, phase: i * 1.3});
    }
    vg.position.set(0, 0, 0); root.add(vg);
    registerProp(vg, 'volcano', 4, 150, 240, 18, 34, 0, 0, '#f97316', {isSolid: true, halfW: 16, halfD: 16});
  } else if (mapId === 'desert') {
    // --- DESERT WORLD: dunes, cacti, rock mesas, oasis, tents, low-poly camels, bones ---
    const cactusMat = new THREE.MeshStandardMaterial({color: '#16a34a', roughness: 0.8});
    const mesaMat = new THREE.MeshStandardMaterial({color: '#b45309', roughness: 0.92, flatShading: true});
    const strataLightMat = new THREE.MeshStandardMaterial({color: '#f59e0b', roughness: 0.9, flatShading: true});
    const canyonMat = new THREE.MeshStandardMaterial({color: '#9a3412', roughness: 0.92, flatShading: true});
    const boneMat = new THREE.MeshStandardMaterial({color: '#f5f5f4', roughness: 0.85});
    const camelMat = new THREE.MeshStandardMaterial({color: '#d97706', roughness: 0.85});
    const tentMat = new THREE.MeshStandardMaterial({color: '#fef3c7', roughness: 0.82});
    const tentStripe = new THREE.MeshStandardMaterial({color: '#dc2626', roughness: 0.78});
    const palmLeafMat = new THREE.MeshStandardMaterial({color: '#65a30d', roughness: 0.85});
    disposables.push(cactusMat, mesaMat, strataLightMat, canyonMat, boneMat, camelMat, tentMat, tentStripe, palmLeafMat);
    const sandstoneTex = sandstoneTexture(256);
    const sandstoneMat = new THREE.MeshStandardMaterial({map: sandstoneTex, roughness: 0.93, flatShading: true});
    const tentStripeTex = awningStripeTexture('#fef3c7', '#dc2626', 256);
    const tentStripeTexMat = new THREE.MeshStandardMaterial({map: tentStripeTex, roughness: 0.82, side: THREE.DoubleSide});
    const tentPlainTex = plankTexture('#fef3c7', 'rgba(146,64,14,0.55)', 256);
    const tentPlainMat = new THREE.MeshStandardMaterial({map: tentPlainTex, roughness: 0.84, side: THREE.DoubleSide});
    const crateTexDes = crateTexture(256);
    const crateMatDes = new THREE.MeshStandardMaterial({map: crateTexDes, roughness: 0.86});
    const barrelTexDes = barrelTexture(256);
    const barrelMatDes = new THREE.MeshStandardMaterial({map: barrelTexDes, roughness: 0.84});
    disposables.push(sandstoneTex, sandstoneMat, tentStripeTex, tentStripeTexMat, tentPlainTex, tentPlainMat, crateTexDes, crateMatDes, barrelTexDes, barrelMatDes);

    // EF0: Bones & desert shrubs
    createInstancedScatter(roundedBox(2.5, 0.55, 0.55, 0.26), boneMat, 36, 'bone', 0, 4, 9, 1.4, 1.2, '#f5f5f4', () => ({
      x: (rng() - 0.5) * 320,
      z: (rng() - 0.5) * 320,
      sc: 1.5,
      rotY: rng() * 6.28,
    }));
    createInstancedScatter(unitSphereGeo, palmLeafMat, 30, 'shrub', 0, 5, 10, 1.3, 1.4, '#65a30d', () => ({
      x: (rng() - 0.5) * 310,
      z: (rng() - 0.5) * 310,
      sc: 1.6 + rng() * 0.8,
      rotY: rng() * 6.28,
    }));

    // EF1: Cacti & boulders
    for (let i = 0; i < 42; i++) {
      const x = (rng() - 0.5) * 320, z = (rng() - 0.5) * 320;
      if (Math.hypot(x, z) < 34) continue;
      const cg = new THREE.Group();
      const stem = new THREE.Mesh(taperedCylinder(0.62, 0.5, 6.0, 10), cactusMat); stem.castShadow = true; cg.add(stem);
      const stemCap = new THREE.Mesh(unitSphereGeo, cactusMat); stemCap.position.y = 6.0; stemCap.scale.setScalar(1.0); cg.add(stemCap);
      const armR = (side: number, baseY: number, armH: number) => {
        const horiz = new THREE.Mesh(taperedCylinder(0.34, 0.34, 1.15, 8), cactusMat);
        horiz.position.set(side * 0.95, baseY, 0);
        horiz.rotation.z = Math.PI / 2;
        cg.add(horiz);
        const elbow = new THREE.Mesh(unitSphereGeo, cactusMat);
        elbow.position.set(side * 1.5, baseY + 0.15, 0);
        elbow.scale.setScalar(0.68);
        cg.add(elbow);
        const vert = new THREE.Mesh(taperedCylinder(0.36, 0.3, armH, 8), cactusMat);
        vert.position.set(side * 1.5, baseY + 0.15, 0);
        cg.add(vert);
        const vCap = new THREE.Mesh(unitSphereGeo, cactusMat);
        vCap.position.set(side * 1.5, baseY + 0.15 + armH, 0);
        vCap.scale.setScalar(0.6);
        cg.add(vCap);
      };
      armR(1, 3.1, 1.9);
      armR(-1, 2.5, 1.5);
      const flowerMat = new THREE.MeshStandardMaterial({color: '#ec4899', roughness: 0.6});
      const flower = new THREE.Mesh(unitSphereGeo, flowerMat); flower.position.set(0, 6.15, 0); flower.scale.setScalar(0.6); cg.add(flower);
      const flower2 = new THREE.Mesh(unitSphereGeo, flowerMat); flower2.position.set(1.4, 4.15, 0); flower2.scale.setScalar(0.45); cg.add(flower2);
      disposables.push(flowerMat);
      cg.position.set(x, 0, z); cg.rotation.y = rng() * 6.28; root.add(cg);
      registerProp(cg, 'cactus', 1, 11, 18, 1.9, 6.2, x, z, '#16a34a');
    }

    // EF2: Nomad tents & low-poly camels!
    for (let i = 0; i < 14; i++) {
      const x = (rng() - 0.5) * 280, z = (rng() - 0.5) * 280;
      if (Math.hypot(x, z) < 42) continue;
      const tg = new THREE.Group();
      const base = new THREE.Mesh(prismRoof(7.4, 5.2, 7.4), i % 2 === 0 ? tentPlainMat : tentStripeTexMat); base.castShadow = true; tg.add(base);
      const tentRidge = new THREE.Mesh(roundedBoxCentered(0.4, 0.35, 7.5, 0.13), tentStripe); tentRidge.position.y = 5.25; tg.add(tentRidge);
      const tentSkirt = new THREE.Mesh(taperedBox(7.9, 7.9, 7.5, 7.5, 0.55), tentMat); tg.add(tentSkirt);
      const flapMat = new THREE.MeshStandardMaterial({color: '#92400e', roughness: 0.85});
      const flap = new THREE.Mesh(centeredBoxGeo, flapMat); flap.position.set(0, 1.5, -3.35); flap.rotation.x = 0.32; flap.scale.set(1.8, 2.6, 0.25); tg.add(flap);
      const pole = new THREE.Mesh(unitCylGeo, flapMat); pole.position.y = 5.2; pole.scale.set(0.14, 1.6, 0.14); tg.add(pole);
      const flag = new THREE.Mesh(centeredBoxGeo, tentStripe); flag.position.set(0.55, 6.4, 0); flag.scale.set(1.1, 0.6, 0.12); tg.add(flag);
      disposables.push(flapMat);
      tg.position.set(x, 0, z); root.add(tg);
      registerProp(tg, 'tent', 2, 24, 40, 4.0, 5.4, x, z, '#fef3c7');
    }
    for (let i = 0; i < 14; i++) {
      const x = (rng() - 0.5) * 260, z = (rng() - 0.5) * 260;
      if (Math.hypot(x, z) < 38) continue;
      const cm = new THREE.Group();
      const body = new THREE.Mesh(roundedBox(1.45, 1.5, 3.25, 0.42), camelMat); body.position.set(0, 1.5, 0); body.castShadow = true; cm.add(body);
      const chest = new THREE.Mesh(unitSphereGeo, camelMat); chest.position.set(0, 2.0, -1.35); chest.scale.set(1.25, 1.35, 1.1); cm.add(chest);
      const hump = new THREE.Mesh(unitSphereGeo, camelMat); hump.position.set(0, 3.1, 0); hump.scale.set(1.2, 1.2, 1.5); cm.add(hump);
      const blanketMat = new THREE.MeshStandardMaterial({color: '#dc2626', roughness: 0.75});
      const blanket = new THREE.Mesh(centeredBoxGeo, blanketMat); blanket.position.set(0, 3.55, 0); blanket.scale.set(1.7, 0.35, 1.9); cm.add(blanket);
      const blanketTrim = new THREE.Mesh(centeredBoxGeo, tentMat); blanketTrim.position.set(0, 3.3, 0); blanketTrim.scale.set(1.75, 0.18, 1.95); cm.add(blanketTrim);
      const tail = new THREE.Mesh(unitBoxGeo, camelMat); tail.position.set(0, 2.0, 1.75); tail.rotation.x = 0.4; tail.scale.set(0.2, 1.3, 0.2); cm.add(tail);
      disposables.push(blanketMat);
      const neck = new THREE.Mesh(taperedBox(0.7, 0.7, 0.5, 0.5, 2.1), camelMat); neck.position.set(0, 2.5, -1.7); neck.rotation.x = -0.35; cm.add(neck);
      const head = new THREE.Mesh(roundedBox(0.75, 0.75, 1.3, 0.26), camelMat); head.position.set(0, 4.1, -2.35); cm.add(head);
      [-0.28, 0.28].forEach((ex) => {
        const ear = new THREE.Mesh(unitConeGeo, camelMat); ear.position.set(ex, 4.85, -2.0); ear.scale.set(0.32, 0.5, 0.32); cm.add(ear);
      });
      [[-0.45, -1.1], [0.45, -1.1], [-0.45, 1.1], [0.45, 1.1]].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(taperedCylinder(0.19, 0.14, 1.6, 7), camelMat); leg.position.set(lx, 0, lz); cm.add(leg);
        const foot = new THREE.Mesh(roundedBox(0.4, 0.18, 0.55, 0.07), camelMat); foot.position.set(lx, 0, lz - 0.08); cm.add(foot);
      });
      const ry = rng() * 6.28;
      cm.position.set(x, 0, z); cm.rotation.y = ry; root.add(cm);
      registerProp(cm, 'camel', 2, 22, 36, 2.4, 4.4, x, z, '#d97706', {rotY: ry});
    }

    // EF3 & EF4+: Rock Mesas & Towering Canyon Pillars
    const mesaSpots: [number, number, number][] = [
      [-92, -88, 3], [92, -88, 3], [-92, 88, 3], [92, 88, 3],
      [-145, 0, 4], [145, 0, 4], [0, -145, 4], [0, 145, 4],
    ];
    mesaSpots.forEach(([x, z, ef]) => {
      const mg = new THREE.Group();
      const h = ef === 4 ? 26 : 15;
      const r = ef === 4 ? 20 : 14;
      // tapered stacked strata slabs (each layer narrower + slight rotation)
      const layers = ef === 4 ? 5 : 4;
      let ly = 0;
      for (let li = 0; li < layers; li++) {
        const lh = h / layers;
        const shrink = 1 - li * 0.11;
        const slab = new THREE.Mesh(
          taperedBox(r * shrink * 1.55, r * 0.85 * shrink * 1.55, r * shrink * 1.38, r * 0.85 * shrink * 1.38, lh),
          li % 2 === 0 ? sandstoneMat : ef === 4 ? canyonMat : mesaMat,
        );
        slab.position.y = ly;
        slab.rotation.y = (li % 2 === 0 ? 1 : -1) * 0.06 * li;
        slab.castShadow = true;
        mg.add(slab);
        ly += lh;
      }
      const top = new THREE.Mesh(taperedBox(r * 0.72, r * 0.62, r * 0.6, r * 0.52, 2.4), ef === 4 ? mesaMat : canyonMat);
      top.position.y = h; mg.add(top);
      const topBoulder = new THREE.Mesh(irregularCone(r * 0.22, 3.2, 31 + Math.round(x), 9, 3), strataLightMat);
      topBoulder.position.set(r * 0.18, h + 2.2, -r * 0.1);
      mg.add(topBoulder);
      mg.position.set(x, 0, z); root.add(mg);
      registerProp(mg, ef === 4 ? 'canyon' : 'mesa', ef, ef === 4 ? 95 : 50, ef === 4 ? 160 : 88, r * 0.52, h + 2, x, z, '#b45309', {isSolid: true, halfW: r * 0.45, halfD: r * 0.4});
    });
    // Round-3 desert scatter: clay pots + small rocks
    const potGeo = new THREE.CylinderGeometry(0.62, 0.4, 1.15, 9);
    potGeo.translate(0, 0.57, 0);
    const potMat = new THREE.MeshStandardMaterial({color: '#c2410c', roughness: 0.8, flatShading: true});
    disposables.push(potGeo, potMat);
    createInstancedScatter(potGeo, potMat, 20, 'bone', 0, 4, 9, 0.95, 1.15, '#c2410c', () => {
      const a = rng() * 6.28, r = 44 + rng() * 120;
      return {x: Math.cos(a) * r, z: Math.sin(a) * r, sc: 0.85 + rng() * 0.5, rotY: rng() * 6.28};
    });
    const pebbleMat = new THREE.MeshStandardMaterial({color: '#a16207', roughness: 0.9, flatShading: true});
    disposables.push(pebbleMat);
    createInstancedScatter(irregularCone(1.1, 1.3, 71, 8, 3), pebbleMat, 22, 'rock', 0, 5, 9, 1.2, 1.3, '#a16207', () => {
      const a = rng() * 6.28, r = 40 + rng() * 132;
      return {x: Math.cos(a) * r, z: Math.sin(a) * r, sc: 0.7 + rng() * 0.7, rotY: rng() * 6.28};
    });

    // Desert supply crates & water barrels around the oasis rim
    createInstancedScatter(chamferedBox(1.8, 1.8, 1.8, 0.12), crateMatDes, 16, 'bone', 0, 6, 11, 1.5, 1.8, '#d97706', () => {
      const a = rng() * 6.28, r = 52 + rng() * 26;
      return {x: Math.cos(a) * r, z: Math.sin(a) * r, sc: 0.9 + rng() * 0.4, rotY: rng() * 6.28};
    });
    createInstancedScatter(barrelGeo(0.9, 2.0), barrelMatDes, 14, 'bone', 0, 7, 12, 1.3, 2.0, '#b45309', () => {
      const a = rng() * 6.28, r = 54 + rng() * 24;
      return {x: Math.cos(a) * r, z: Math.sin(a) * r, sc: 1, rotY: rng() * 6.28};
    });
    createInstancedScatter(irregularCone(1.6, 2.2, 47, 9, 3), mesaMat, 24, 'rock', 1, 9, 15, 1.8, 2.2, '#b45309', () => ({
      x: (rng() - 0.5) * 320,
      z: (rng() - 0.5) * 320,
      sc: 0.9 + rng() * 1.1,
      rotY: rng() * 6.28,
    }));

    // Oasis centerpiece: reflective water disc + palm cluster + rocks
    const oasisWaterMat = new THREE.MeshStandardMaterial({color: '#22d3ee', roughness: 0.12, metalness: 0.45});
    const oasisPalmTrunkMat = new THREE.MeshStandardMaterial({color: '#92400e', roughness: 0.9});
    disposables.push(oasisWaterMat, oasisPalmTrunkMat);
    const oasisDisc = new THREE.Mesh(unitCylGeo, oasisWaterMat);
    oasisDisc.position.y = 0.08;
    oasisDisc.scale.set(34, 0.16, 26);
    root.add(oasisDisc);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.3;
      const px = Math.cos(a) * 38;
      const pz = Math.sin(a) * 30;
      const pg = new THREE.Group();
      const trunk = new THREE.Mesh(unitCylGeo, oasisPalmTrunkMat);
      trunk.scale.set(0.7, 8.6, 0.7);
      trunk.rotation.z = Math.cos(a) * 0.14;
      trunk.castShadow = true;
      pg.add(trunk);
      for (let f = 0; f < 6; f++) {
        const frond = new THREE.Mesh(frondGeo(4.6, 1.1), palmLeafMat);
        frond.position.set(0, 8.5, 0);
        frond.rotation.y = (f / 6) * 6.28;
        frond.rotation.z = -0.3;
        pg.add(frond);
      }
      pg.position.set(px, 0, pz);
      root.add(pg);
      registerProp(pg, 'palm', 1, 13, 20, 2.2, 8.8, px, pz, '#16a34a');
    }
    // Dune mounds (soft sand humps)
    const duneMat = new THREE.MeshStandardMaterial({color: '#fbbf24', roughness: 0.95, flatShading: true});
    disposables.push(duneMat);
    createInstancedScatter(unitSphereGeo, duneMat, 22, 'shrub', 0, 2, 5, 3.2, 1.1, '#fbbf24', () => {
      const a = rng() * 6.28, r = 70 + rng() * 100;
      return {x: Math.cos(a) * r, z: Math.sin(a) * r, sc: 2.2 + rng() * 2.6, rotY: rng() * 6.28};
    });
  } else {
    // --- SNOW WORLD: snowmen, pine trees, igloos, cabins, icebergs, ice spires ---
    const snowMat = new THREE.MeshStandardMaterial({color: '#f8fafc', roughness: 0.78});
    const pineMat = new THREE.MeshStandardMaterial({color: '#15803d', roughness: 0.85, flatShading: true});
    const trunkMat = new THREE.MeshStandardMaterial({color: '#78350f', roughness: 0.9});
    const iceMat = new THREE.MeshStandardMaterial({color: '#7dd3fc', roughness: 0.22, metalness: 0.35, flatShading: true});
    const deepIceMat = new THREE.MeshStandardMaterial({color: '#38bdf8', roughness: 0.2, metalness: 0.4, flatShading: true});
    const carrotMat = new THREE.MeshStandardMaterial({color: '#f97316', roughness: 0.6});
    const cabinMat = new THREE.MeshStandardMaterial({color: '#92400e', roughness: 0.82});
    disposables.push(snowMat, pineMat, trunkMat, iceMat, deepIceMat, carrotMat, cabinMat);
    const iceBlockTex = iceBlockTexture(256);
    const iglooMat = new THREE.MeshStandardMaterial({map: iceBlockTex, roughness: 0.55});
    const cabinPlankTex = plankTexture('#92400e', 'rgba(40,18,4,0.85)', 256);
    const cabinPlankMat = new THREE.MeshStandardMaterial({map: cabinPlankTex, roughness: 0.84});
    const cabinShingleTex = shingleTexture('#7c2d12', '#431407', 256);
    const cabinShingleMat = new THREE.MeshStandardMaterial({map: cabinShingleTex, roughness: 0.86});
    const cabinDoorTex = doorTexture('#7f1d1d', 256);
    const cabinDoorMat = new THREE.MeshStandardMaterial({map: cabinDoorTex, roughness: 0.72});
    const crateTexSnow = crateTexture(256);
    const crateMatSnow = new THREE.MeshStandardMaterial({map: crateTexSnow, roughness: 0.86});
    const barrelTexSnow = barrelTexture(256);
    const barrelMatSnow = new THREE.MeshStandardMaterial({map: barrelTexSnow, roughness: 0.84});
    disposables.push(iceBlockTex, iglooMat, cabinPlankTex, cabinPlankMat, cabinShingleTex, cabinShingleMat, cabinDoorTex, cabinDoorMat, crateTexSnow, crateMatSnow, barrelTexSnow, barrelMatSnow);

    // EF0: Snowmen & snow mounds
    for (let i = 0; i < 26; i++) {
      const x = (rng() - 0.5) * 300, z = (rng() - 0.5) * 300;
      if (Math.hypot(x, z) < 38) continue;
      const sm = new THREE.Group();
      const b1 = new THREE.Mesh(unitSphereGeo, snowMat); b1.position.y = 0.9; b1.scale.setScalar(1.9); sm.add(b1);
      const b2 = new THREE.Mesh(unitSphereGeo, snowMat); b2.position.y = 2.15; b2.scale.setScalar(1.35); sm.add(b2);
      const b3 = new THREE.Mesh(unitSphereGeo, snowMat); b3.position.y = 3.1; b3.scale.setScalar(0.95); sm.add(b3);
      const nose = new THREE.Mesh(unitConeGeo, carrotMat); nose.position.set(0, 3.1, -0.55); nose.rotation.x = -Math.PI / 2; nose.scale.set(0.28, 0.7, 0.28); sm.add(nose);
      const scarfMat = new THREE.MeshStandardMaterial({color: '#dc2626', roughness: 0.7});
      const scarf = new THREE.Mesh(collarGeo(0.52, 0.2), scarfMat); scarf.position.y = 2.68; sm.add(scarf);
      const scarfTail = new THREE.Mesh(centeredBoxGeo, scarfMat); scarfTail.position.set(0.55, 2.15, -0.75); scarfTail.rotation.x = 0.25; scarfTail.scale.set(0.5, 1.1, 0.16); sm.add(scarfTail);
      const hatMat = new THREE.MeshStandardMaterial({color: '#1e293b', roughness: 0.6});
      const brim = new THREE.Mesh(unitCylGeo, hatMat); brim.position.y = 3.82; brim.scale.set(1.15, 0.12, 1.15); sm.add(brim);
      const crown = new THREE.Mesh(unitCylGeo, hatMat); crown.position.y = 4.15; crown.scale.set(0.68, 0.75, 0.68); sm.add(crown);
      [-1, 1].forEach((side) => {
        const arm = new THREE.Mesh(unitCylGeo, trunkMat);
        arm.position.set(side * 1.15, 2.35, 0);
        arm.rotation.z = side * 1.05;
        arm.scale.set(0.1, 1.9, 0.1);
        sm.add(arm);
        const eye = new THREE.Mesh(unitSphereGeo, hatMat);
        eye.position.set(side * 0.22, 3.3, -0.5);
        eye.scale.setScalar(0.13);
        sm.add(eye);
      });
      disposables.push(scarfMat, hatMat);
      sm.position.set(x, 0, z); sm.rotation.y = rng() * 6.28; root.add(sm);
      registerProp(sm, 'snowman', 0, 5, 11, 1.3, 3.6, x, z, '#f8fafc');
    }
    createInstancedScatter(unitSphereGeo, snowMat, 32, 'snowMound', 0, 4, 9, 1.4, 1.3, '#e2e8f0', () => ({
      x: (rng() - 0.5) * 330,
      z: (rng() - 0.5) * 330,
      sc: 2.2 + rng() * 1.4,
      rotY: rng() * 6.28,
    }));

    // EF1: Frosted Pine trees
    for (let i = 0; i < 46; i++) {
      const x = (rng() - 0.5) * 320, z = (rng() - 0.5) * 320;
      if (Math.hypot(x, z) < 42) continue;
      const pg = new THREE.Group();
      const tr = new THREE.Mesh(taperedCylinder(0.5, 0.32, 2.2, 8), trunkMat); pg.add(tr);
      const c1 = new THREE.Mesh(unitConeGeo, pineMat); c1.position.y = 1.9; c1.scale.set(4.5, 4.2, 4.5); pg.add(c1);
      const c2 = new THREE.Mesh(unitConeGeo, pineMat); c2.position.y = 4.2; c2.scale.set(3.4, 3.6, 3.4); pg.add(c2);
      const snowTier1 = new THREE.Mesh(unitConeGeo, snowMat); snowTier1.position.y = 3.1; snowTier1.scale.set(4.0, 2.4, 4.0); pg.add(snowTier1);
      const snowTier2 = new THREE.Mesh(unitConeGeo, snowMat); snowTier2.position.y = 5.1; snowTier2.scale.set(2.9, 2.0, 2.9); pg.add(snowTier2);
      const cap = new THREE.Mesh(unitConeGeo, snowMat); cap.position.y = 6.6; cap.scale.set(1.9, 1.9, 1.9); pg.add(cap);
      pg.position.set(x, 0, z); root.add(pg);
      registerProp(pg, 'pine', 1, 13, 20, 2.4, 8.2, x, z, '#15803d');
    }

    // EF2: Igloos
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.28 + 0.2;
      const r = 74 + (i % 3) * 28;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const ig = new THREE.Group();
      const dome = new THREE.Mesh(domeGeo(4.2, 20, 12), iglooMat);
      dome.castShadow = true;
      ig.add(dome);
      const tunnel = new THREE.Mesh(roundedBox(2.5, 2.4, 2.4, 0.55), iglooMat); tunnel.position.set(0, 0, -4.3); ig.add(tunnel);
      const tunnelRoof = new THREE.Mesh(prismRoof(2.9, 1.0, 2.7), snowMat); tunnelRoof.position.set(0, 2.35, -4.3); tunnelRoof.rotation.y = Math.PI / 2; ig.add(tunnelRoof);
      const iceTrimMat = new THREE.MeshStandardMaterial({color: '#bae6fd', roughness: 0.35, metalness: 0.2});
      [1.1, 2.2, 3.3].forEach((ry) => {
        const ringR = Math.sqrt(Math.max(0.4, 4.2 * 4.2 - ry * ry));
        const ring = new THREE.Mesh(unitCylGeo, iceTrimMat);
        ring.position.y = ry;
        ring.scale.set(ringR * 2 + 0.12, 0.22, ringR * 2 + 0.12);
        ig.add(ring);
      });
      const arch = new THREE.Mesh(unitCylGeo, iceTrimMat); arch.position.set(0, 1.1, -5.15); arch.rotation.x = Math.PI / 2; arch.scale.set(1.9, 0.3, 1.9); ig.add(arch);
      disposables.push(iceTrimMat);
      ig.position.set(x, 0, z); root.add(ig);
      registerProp(ig, 'igloo', 2, 26, 44, 4.4, 4.5, x, z, '#f8fafc', {isSolid: true, halfW: 3.8, halfD: 3.8});
    }

    // EF3: Wooden Ski Cabins
    [[-95, -75], [95, -75], [-95, 75], [95, 75]].forEach(([x, z]) => {
      const cg = new THREE.Group();
      const b = new THREE.Mesh(unitBoxGeo, cabinPlankMat); b.scale.set(11, 8, 9.5); b.castShadow = true; cg.add(b);
      const cBase = new THREE.Mesh(taperedBox(11.9, 10.4, 11.4, 9.9, 1.1), trunkMat); cg.add(cBase);
      [[-5.5, -4.75], [5.5, -4.75], [-5.5, 4.75], [5.5, 4.75]].forEach(([cx, cz]) => {
        const logCorner = new THREE.Mesh(taperedCylinder(0.42, 0.42, 8, 8), trunkMat);
        logCorner.position.set(cx, 0, cz);
        cg.add(logCorner);
      });
      const r = new THREE.Mesh(prismRoof(12.9, 5.0, 11.2), cabinShingleMat); r.position.y = 8; r.castShadow = true; cg.add(r);
      const snowCap = new THREE.Mesh(prismRoof(13.15, 5.05, 11.45), snowMat); snowCap.position.y = 8.28; snowCap.scale.set(1, 0.94, 1); cg.add(snowCap);
      const ridgeS = new THREE.Mesh(roundedBoxCentered(0.55, 0.5, 11.4, 0.18), snowMat); ridgeS.position.y = 13.05; cg.add(ridgeS);
      const chimney = new THREE.Mesh(roundedBox(1.6, 4.2, 1.6, 0.22), cabinMat); chimney.position.set(3.2, 9.6, 1.5); cg.add(chimney);
      const chimSnow = new THREE.Mesh(taperedBox(2.0, 2.0, 1.6, 1.6, 0.5), snowMat); chimSnow.position.set(3.2, 13.8, 1.5); cg.add(chimSnow);
      const porchRoof = new THREE.Mesh(awningGeo(5.4, 2.2, 1.0), cabinShingleMat); porchRoof.position.set(0, 5.6, -4.75); cg.add(porchRoof);
      const porchSnow = new THREE.Mesh(awningGeo(5.5, 2.25, 1.0), snowMat); porchSnow.position.set(0, 5.78, -4.75); cg.add(porchSnow);
      const smokeMat = new THREE.MeshStandardMaterial({color: '#e2e8f0', transparent: true, opacity: 0.7, roughness: 1});
      const puff = new THREE.Mesh(unitSphereGeo, smokeMat); puff.position.set(3.2, 13.6, 1.5); puff.scale.setScalar(2.4); cg.add(puff);
      bobbingProps.push({mesh: puff, baseY: 13.6, phase: x * 0.1});
      const warmWinMat = new THREE.MeshStandardMaterial({color: '#fde68a', emissive: '#f59e0b', emissiveIntensity: 0.85, roughness: 0.4});
      [-3, 3].forEach((wx) => {
        const win = new THREE.Mesh(centeredBoxGeo, warmWinMat); win.position.set(wx, 4.4, -4.8); win.scale.set(1.9, 1.9, 0.25); cg.add(win);
      });
      const door = new THREE.Mesh(centeredBoxGeo, cabinDoorMat); door.position.set(0, 3.1, -4.84); door.scale.set(2.2, 4.6, 0.22); cg.add(door);
      [-3, 3].forEach((wx) => {
        const sillS = new THREE.Mesh(roundedBoxCentered(2.3, 0.24, 0.4, 0.08), snowMat); sillS.position.set(wx, 3.35, -4.9); cg.add(sillS);
        const lintelS = new THREE.Mesh(roundedBoxCentered(2.3, 0.24, 0.4, 0.08), trunkMat); lintelS.position.set(wx, 5.5, -4.9); cg.add(lintelS);
      });
      disposables.push(smokeMat, warmWinMat);
      cg.position.set(x, 0, z); root.add(cg);
      registerProp(cg, 'cabin', 3, 52, 92, 6.2, 13.5, x, z, '#92400e', {isSolid: true, halfW: 5.5, halfD: 4.8});
    });

    // EF4+: Glacial Ice Spires & Outer Edge Icebergs
    [[-56, -42], [56, -42], [-56, 42], [56, 42]].forEach(([x, z]) => {
      const sg = new THREE.Group();
      const s1 = new THREE.Mesh(irregularCone(7.2, 28, 61 + Math.round(x), 14, 6), iceMat); s1.castShadow = true; sg.add(s1);
      const s2 = new THREE.Mesh(irregularCone(4.8, 19, 83 + Math.round(z), 12, 5), deepIceMat); s2.position.set(4.5, 0, 2); sg.add(s2);
      const s3 = new THREE.Mesh(irregularCone(3.2, 11, 97 + Math.round(x + z), 10, 4), iceMat); s3.position.set(-4.2, 0, -2.4); sg.add(s3);
      sg.position.set(x, 0, z); root.add(sg);
      registerProp(sg, 'iceSpire', 4, 96, 162, 6.8, 28, x, z, '#7dd3fc', {isSolid: true, halfW: 6.2, halfD: 6.2});
    });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.28;
      const x = Math.cos(a) * 168, z = Math.sin(a) * 168;
      const ib = new THREE.Group();
      const berg = new THREE.Mesh(irregularCone(8.6, 22, 113 + i * 7, 16, 6), deepIceMat); berg.castShadow = true; ib.add(berg);
      const berg2 = new THREE.Mesh(irregularCone(5.2, 13, 131 + i * 11, 12, 5), iceMat); berg2.position.set(6.5, 0, 3); ib.add(berg2);
      ib.position.set(x, 0, z); root.add(ib);
      registerProp(ib, 'iceberg', 4, 100, 170, 8.0, 22, x, z, '#38bdf8', {isSolid: true, halfW: 7.0, halfD: 6.5});
    }
    // Supply crates, barrels & sleds near cabins
    createInstancedScatter(chamferedBox(1.8, 1.8, 1.8, 0.12), crateMatSnow, 18, 'snowMound', 0, 6, 11, 1.5, 1.8, '#d97706', () => {
      const spots: [number, number][] = [[-82, -62], [82, -62], [-82, 62], [82, 62]];
      const [px, pz] = spots[Math.floor(rng() * spots.length)];
      return {x: px + (rng() - 0.5) * 18, z: pz + (rng() - 0.5) * 18, sc: 0.9 + rng() * 0.4, rotY: rng() * 6.28};
    });
    createInstancedScatter(barrelGeo(0.9, 2.0), barrelMatSnow, 14, 'snowMound', 0, 7, 12, 1.3, 2.0, '#b45309', () => {
      const spots: [number, number][] = [[-108, -62], [108, 62], [-108, 62], [108, -62]];
      const [px, pz] = spots[Math.floor(rng() * spots.length)];
      return {x: px + (rng() - 0.5) * 16, z: pz + (rng() - 0.5) * 16, sc: 1, rotY: rng() * 6.28};
    });
    [[-70, -95], [70, 95], [-70, 95], [70, -95]].forEach(([x, z]) => {
      const sled = new THREE.Group();
      [-0.55, 0.55].forEach((rx) => {
        const runner = new THREE.Mesh(roundedBoxCentered(0.16, 0.22, 3.4, 0.07), carrotMat);
        runner.position.set(rx, 0.22, 0);
        sled.add(runner);
        const curl = new THREE.Mesh(collarGeo(0.32, 0.09), carrotMat);
        curl.position.set(rx, 0.5, -1.75);
        curl.rotation.y = Math.PI / 2;
        sled.add(curl);
      });
      const deckS = new THREE.Mesh(roundedBox(1.7, 0.22, 3.0, 0.08), cabinPlankMat); deckS.position.y = 0.5; sled.add(deckS);
      const seatS = new THREE.Mesh(roundedBox(1.5, 0.5, 0.9, 0.16), carrotMat); seatS.position.set(0, 0.72, 0.8); sled.add(seatS);
      sled.position.set(x, 0, z); sled.rotation.y = rng() * 6.28; root.add(sled);
      registerProp(sled, 'snowMound', 1, 10, 16, 1.9, 1.3, x, z, '#f97316');
    });

    // Glossy frozen-lake disc at center + drifting sparkle crystals
    const lakeMat = new THREE.MeshStandardMaterial({color: '#7dd3fc', roughness: 0.12, metalness: 0.4, transparent: true, opacity: 0.55});
    disposables.push(lakeMat);
    const lakeDisc = new THREE.Mesh(unitCylGeo, lakeMat);
    lakeDisc.position.y = 0.05;
    lakeDisc.scale.set(50, 0.1, 39);
    root.add(lakeDisc);
    const sparkleMat = new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: 0.9});
    disposables.push(sparkleMat);
    createInstancedScatter(unitConeGeo, sparkleMat, 36, 'snowMound', 0, 1, 2, 0.5, 0.5, '#ffffff', () => ({
      x: (rng() - 0.5) * 320,
      z: (rng() - 0.5) * 320,
      sc: 0.35 + rng() * 0.4,
      rotY: rng() * 6.28,
    }));
    // Round-3 snow scatter: snowballs + glowing lanterns
    const snowballGeo = new THREE.IcosahedronGeometry(0.55, 1);
    snowballGeo.translate(0, 0.5, 0);
    const snowballMat = new THREE.MeshStandardMaterial({color: '#ffffff', roughness: 0.55, flatShading: true});
    disposables.push(snowballGeo, snowballMat);
    createInstancedScatter(snowballGeo, snowballMat, 30, 'snowMound', 0, 3, 7, 0.85, 1.0, '#ffffff', () => ({
      x: (rng() - 0.5) * 320,
      z: (rng() - 0.5) * 320,
      sc: 0.8 + rng() * 0.7,
      rotY: rng() * 6.28,
    }));
    const lanternMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#f59e0b',
      emissiveIntensity: 0.85,
      roughness: 0.5,
    });
    disposables.push(lanternMat);
    createInstancedScatter(roundedBox(0.85, 1.15, 0.85, 0.14), lanternMat, 16, 'snowMound', 0, 4, 9, 0.9, 1.15, '#f59e0b', () => {
      const a = rng() * 6.28, r = 60 + rng() * 105;
      return {x: Math.cos(a) * r, z: Math.sin(a) * r, sc: 1, rotY: rng() * 6.28};
    });
  }

  // --- Soft contact shadows (blob AO) under larger props ---
  {
    const blobCanvas = document.createElement('canvas');
    blobCanvas.width = 128;
    blobCanvas.height = 128;
    const bctx = blobCanvas.getContext('2d')!;
    const grad = bctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    grad.addColorStop(0, 'rgba(15,23,42,0.55)');
    grad.addColorStop(0.65, 'rgba(15,23,42,0.32)');
    grad.addColorStop(1, 'rgba(15,23,42,0)');
    bctx.fillStyle = grad;
    bctx.fillRect(0, 0, 128, 128);
    const blobTex = new THREE.CanvasTexture(blobCanvas);
    const blobGeo = new THREE.PlaneGeometry(2, 2);
    blobGeo.rotateX(-Math.PI / 2);
    const blobMat = new THREE.MeshBasicMaterial({
      map: blobTex,
      transparent: true,
      depthWrite: false,
    });
    const blobProps = props.filter((p) => p.baseRadius >= 1.25).slice(0, 420);
    const blobMesh = new THREE.InstancedMesh(blobGeo, blobMat, Math.max(1, blobProps.length));
    blobProps.forEach((p, i) => {
      const r = Math.max(1.1, p.baseRadius * 1.3);
      dummy.position.set(p.homeX, 0.055, p.homeZ);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(r, 1, r * 0.92);
      dummy.updateMatrix();
      blobMesh.setMatrixAt(i, dummy.matrix);
    });
    blobMesh.count = blobProps.length;
    blobMesh.instanceMatrix.needsUpdate = true;
    blobMesh.renderOrder = 1;
    root.add(blobMesh);
    disposables.push(blobTex, blobGeo, blobMat);
  }

  // --- Shared Drifting Sky Clouds + Central Dark Storm Cloud ---
  const cloudsGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: mapId === 'desert' ? '#fef3c7' : '#ffffff',
    emissive: mapId === 'desert' ? '#fef3c7' : '#f8fafc',
    emissiveIntensity: 0.32,
    roughness: 0.95,
    flatShading: true,
  });
  const cloudShadeMat = new THREE.MeshStandardMaterial({
    color: mapId === 'desert' ? '#fde68a' : '#dbeafe',
    emissive: '#e0f2fe',
    emissiveIntensity: 0.18,
    roughness: 0.95,
    flatShading: true,
  });
  const puffGeo = new THREE.IcosahedronGeometry(6.5, 1);
  disposables.push(cloudMat, cloudShadeMat, puffGeo);
  for (let i = 0; i < 16; i++) {
    const cg = new THREE.Group();
    const puffs = 4 + (i % 2);
    for (let p = 0; p < puffs; p++) {
      const m = new THREE.Mesh(puffGeo, p === puffs - 1 ? cloudShadeMat : cloudMat);
      const t = puffs > 1 ? p / (puffs - 1) : 0.5;
      m.position.set((t - 0.5) * 22, Math.sin(t * Math.PI) * 3.4 + (p % 2) * 1.4, (rng() - 0.5) * 6);
      const sc = 1.15 + Math.sin(t * Math.PI) * 0.75;
      m.scale.set(sc * 1.35, sc * 0.62, sc * 1.0);
      cg.add(m);
    }
    const ang = (i / 16) * Math.PI * 2 + rng() * 0.3;
    const rad = 105 + rng() * 125;
    cg.position.set(Math.cos(ang) * rad, 56 + rng() * 30, Math.sin(ang) * rad);
    cg.scale.setScalar(1.15 + rng() * 0.7);
    cloudsGroup.add(cg);
  }
  root.add(cloudsGroup);

  const stormCloudGroup = new THREE.Group();
  stormCloudGroup.position.set(0, 76, 0);
  const stormMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    emissive: '#0f172a',
    emissiveIntensity: 0.35,
    roughness: 0.95,
    flatShading: true,
  });
  const stormGeo = new THREE.IcosahedronGeometry(14, 0);
  disposables.push(stormMat, stormGeo);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = i === 0 ? 0 : 19 + (i % 2) * 8;
    const m = new THREE.Mesh(stormGeo, stormMat);
    m.position.set(Math.cos(a) * r, (i % 3) * 2.6, Math.sin(a) * r);
    m.scale.set(1.45, 0.58, 1.35);
    stormCloudGroup.add(m);
  }
  root.add(stormCloudGroup);

  return {
    root,
    props,
    solidBuildings,
    drivingCars,
    cloudsGroup,
    stormCloudGroup,
    waterMesh,
    waterTexA: waterTex,
    waterTexB,
    foamMat,
    boundaryRingMat,
    roadMat,
    animatedRotors,
    bobbingProps,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

export const buildCityArena = (seed = 2026) => buildMapArena('city', seed);
