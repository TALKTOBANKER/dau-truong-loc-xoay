// tslint:disable
/* eslint-disable */
import * as THREE from 'three';
import {SKIN_BY_ID, type SkinConfig, type SkinId} from './constants';
import {getDustRingTexture, getFunnelTexture, getGoldenAuraTexture} from './astraAssets';

/** Sprite tint: painted funnel colored by skin, dark enough to read on bright ground. */
function funnelTint(skin: SkinConfig): THREE.Color {
  return new THREE.Color('#e8eef4').lerp(new THREE.Color(skin.midColor), 0.58);
}

// ============================================================================
// TORNADO FACTORY & PROCEDURAL TEXTURES (With Lv1–Lv5 Cosmetic Upgrades)
// ============================================================================

const textureCache = new Map<string, THREE.CanvasTexture>();

/** Creates a reusable procedural canvas texture with diagonal swirl streaks. */
export function getSwirlTexture(skinId: SkinId): THREE.CanvasTexture {
  const key = `swirl_${skinId}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const skin = SKIN_BY_ID[skinId];
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 256, 256);

  if (skin.isRainbow) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, 'rgba(239,68,68,0.88)');
    grad.addColorStop(0.2, 'rgba(250,204,21,0.88)');
    grad.addColorStop(0.4, 'rgba(34,197,94,0.88)');
    grad.addColorStop(0.6, 'rgba(56,189,248,0.88)');
    grad.addColorStop(0.8, 'rgba(168,85,247,0.88)');
    grad.addColorStop(1.0, 'rgba(236,72,153,0.88)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, skin.outerColor);
    grad.addColorStop(0.55, skin.midColor);
    grad.addColorStop(1, skin.innerColor);
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }

  ctx.globalAlpha = 0.52;
  for (let i = -3; i < 12; i++) {
    const startX = i * 34;
    ctx.strokeStyle = i % 2 === 0 ? skin.innerColor : skin.dustColor;
    ctx.lineWidth = i % 2 === 0 ? 11 : 7;
    ctx.beginPath();
    ctx.moveTo(startX, 0);
    ctx.bezierCurveTo(startX + 42, 85, startX + 96, 170, startX + 140, 256);
    ctx.stroke();
  }

  ctx.globalAlpha = 0.38;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  for (let i = -2; i < 14; i++) {
    const startX = i * 26 + 9;
    ctx.beginPath();
    ctx.moveTo(startX, 0);
    ctx.lineTo(startX + 115, 256);
    ctx.stroke();
  }

  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'destination-in';
  const alphaGrad = ctx.createLinearGradient(0, 0, 0, 256);
  alphaGrad.addColorStop(0.0, 'rgba(255,255,255,0.05)');
  alphaGrad.addColorStop(0.12, 'rgba(255,255,255,0.98)');
  alphaGrad.addColorStop(0.55, 'rgba(255,255,255,1.0)');
  alphaGrad.addColorStop(0.88, 'rgba(255,255,255,0.9)');
  alphaGrad.addColorStop(1.0, 'rgba(255,255,255,0.45)');
  ctx.fillStyle = alphaGrad;
  ctx.fillRect(0, 0, 256, 256);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

/** Creates a rotating spiral ground decal texture matching suction radius. */
export function getSpiralDecalTexture(skinId: SkinId): THREE.CanvasTexture {
  const key = `decal_${skinId}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const skin = SKIN_BY_ID[skinId];
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  const cx = 128;
  const cy = 128;
  const rad = ctx.createRadialGradient(cx, cy, 18, cx, cy, 122);
  rad.addColorStop(0, 'rgba(255,255,255,0.05)');
  rad.addColorStop(0.68, skin.decalColor + '33');
  rad.addColorStop(0.92, skin.decalColor + 'aa');
  rad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rad;
  ctx.beginPath();
  ctx.arc(cx, cy, 122, 0, Math.PI * 2);
  ctx.fill();

  const rainbowColors = ['#ef4444', '#facc15', '#22c55e', '#38bdf8', '#a855f7'];
  for (let arm = 0; arm < 4; arm++) {
    const baseAngle = (arm * Math.PI) / 2;
    ctx.strokeStyle = skin.isRainbow
      ? rainbowColors[arm % rainbowColors.length]
      : skin.decalColor;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    for (let s = 0; s <= 40; s++) {
      const t = s / 40;
      const r = 14 + t * 98;
      const a = baseAngle + t * Math.PI * 1.9;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  ctx.globalAlpha = 0.72;
  ctx.strokeStyle = skin.isRainbow ? '#fef08a' : skin.innerColor;
  ctx.lineWidth = 4;
  ctx.setLineDash([16, 12]);
  ctx.beginPath();
  ctx.arc(cx, cy, 114, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

// Shared unit geometries reused across all tornadoes (player + 8 bots + previews)
let sharedCones: [THREE.CylinderGeometry, THREE.CylinderGeometry, THREE.CylinderGeometry, THREE.CylinderGeometry] | null = null;
let sharedStreakGeo: THREE.TorusGeometry | null = null;
let sharedDecalGeo: THREE.PlaneGeometry | null = null;
let sharedRingGeo: THREE.RingGeometry | null = null;
let sharedAuraGeo: THREE.TorusGeometry | null = null;
let sharedDustGeo: THREE.IcosahedronGeometry | null = null;
let sharedDebrisLeafGeo: THREE.BoxGeometry | null = null;
let sharedDebrisChunkGeo: THREE.BoxGeometry | null = null;
let sharedSparkGeo: THREE.IcosahedronGeometry | null = null;
let sharedBoltGeo: THREE.CylinderGeometry | null = null;
let sharedCrownBandGeo: THREE.TorusGeometry | null = null;
let sharedCrownSpikeGeo: THREE.ConeGeometry | null = null;

function ensureSharedTornadoGeometries() {
  if (sharedCones) return;
  const c0 = new THREE.CylinderGeometry(1.0, 0.24, 1.0, 14, 6, true);
  c0.translate(0, 0.5, 0);
  const c1 = new THREE.CylinderGeometry(0.76, 0.16, 0.96, 12, 5, true);
  c1.translate(0, 0.48, 0);
  const c2 = new THREE.CylinderGeometry(0.46, 0.08, 0.92, 10, 4, true);
  c2.translate(0, 0.46, 0);
  // 4th layer: wide outer mist veil (v1 graphics pass)
  const c3 = new THREE.CylinderGeometry(1.34, 0.34, 1.04, 16, 5, true);
  c3.translate(0, 0.52, 0);
  sharedCones = [c0, c1, c2, c3];

  sharedStreakGeo = new THREE.TorusGeometry(1.0, 0.035, 6, 24, Math.PI * 1.15);
  sharedStreakGeo.rotateX(Math.PI / 2);

  sharedDecalGeo = new THREE.PlaneGeometry(1, 1);
  sharedDecalGeo.rotateX(-Math.PI / 2);

  sharedRingGeo = new THREE.RingGeometry(0.78, 1.0, 32);
  sharedRingGeo.rotateX(-Math.PI / 2);

  sharedAuraGeo = new THREE.TorusGeometry(1.0, 0.09, 8, 32);
  sharedAuraGeo.rotateX(Math.PI / 2);

  sharedDustGeo = new THREE.IcosahedronGeometry(0.32, 0);
  sharedDebrisLeafGeo = new THREE.BoxGeometry(0.32, 0.06, 0.18);
  sharedDebrisChunkGeo = new THREE.BoxGeometry(0.2, 0.2, 0.2);
  sharedSparkGeo = new THREE.IcosahedronGeometry(0.18, 0);
  sharedBoltGeo = new THREE.CylinderGeometry(0.05, 0.02, 0.85, 4);
  sharedBoltGeo.translate(0, 0.45, 0);

  sharedCrownBandGeo = new THREE.TorusGeometry(0.72, 0.09, 8, 16);
  sharedCrownBandGeo.rotateX(Math.PI / 2);
  sharedCrownSpikeGeo = new THREE.ConeGeometry(0.16, 0.42, 4);
  sharedCrownSpikeGeo.translate(0, 0.21, 0);
}

export interface TornadoRig {
  root: THREE.Group;
  tiltGroup: THREE.Group;
  funnelLayers: [THREE.Mesh, THREE.Mesh, THREE.Mesh, THREE.Mesh];
  funnelMats: [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial, THREE.MeshStandardMaterial, THREE.MeshStandardMaterial];
  streakGroup: THREE.Group;
  streakMats: THREE.MeshBasicMaterial[];
  decalMesh: THREE.Mesh;
  decalMat: THREE.MeshBasicMaterial;
  scorchMesh: THREE.Mesh;
  scorchMat: THREE.MeshBasicMaterial;
  playerRing: THREE.Mesh | null;
  funnelSprite: THREE.Sprite;
  funnelSpriteMat: THREE.SpriteMaterial;
  dustRingMesh: THREE.Mesh;
  dustRingMat: THREE.MeshBasicMaterial;
  auraGlowMesh: THREE.Mesh;
  auraGlowMat: THREE.MeshBasicMaterial;
  mistRing: THREE.Mesh;
  mistMat: THREE.MeshBasicMaterial;
  auraRing: THREE.Mesh; // Lv4+ cosmetic upgrade
  auraMat: THREE.MeshBasicMaterial;
  crownGroup: THREE.Group; // Lv4+ crown (full size + rainbow aura at Lv5)
  crownMat: THREE.MeshStandardMaterial;
  crownScaleMul: number;
  orbitBonusGroup: THREE.Group; // Lv3+ cosmetic orbiting particles (richer at Lv5)
  orbitBonusItems: {mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; angle: number; heightFrac: number; radius: number; speed: number; minLvl: number}[];
  dustGroup: THREE.Group;
  dustMeshes: THREE.Mesh[];
  debrisGroup: THREE.Group;
  debrisMeshes: {mesh: THREE.Mesh; angle: number; heightFrac: number; radiusMul: number; speed: number; tumble: number}[];
  fxParticles: {mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number; speed: number; radius: number; angle: number}[];
  lightningLight: THREE.PointLight | null;
  lightningBolt: THREE.Mesh | null;
  lightningTimer: number;
  skinId: SkinId;
  skinLevel: number;
  skin: SkinConfig;
  setSkin: (id: SkinId, level?: number) => void;
  setLevel: (level: number) => void;
}

const DUST_COUNT = 14;
const ORBIT_DEBRIS_COUNT = 16;
const FX_PARTICLE_COUNT = 10;
const ORBIT_BONUS_COUNT = 12;

/** Builds a complete low-poly stylized Tornado Rig shared by player, bots, and previews. */
export function createTornadoRig(skinId: SkinId, isPlayer = false, skinLevel = 1): TornadoRig {
  ensureSharedTornadoGeometries();
  const skin = SKIN_BY_ID[skinId];

  const root = new THREE.Group();
  const tiltGroup = new THREE.Group();
  root.add(tiltGroup);

  const swirlTex = getSwirlTexture(skinId);

  const makeMat = (opacity: number, colorHex: string, emissiveBoost: number) =>
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorHex),
      map: swirlTex,
      emissive: new THREE.Color(skin.emissiveColor),
      emissiveIntensity: skin.emissiveIntensity * emissiveBoost,
      transparent: true,
      opacity,
      roughness: skin.hasMistRing ? 0.25 : 0.65,
      metalness: skin.hasMistRing ? 0.15 : 0.05,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

  const mOuter = makeMat(0.36, skin.outerColor, 0.7);
  const mMid = makeMat(0.44, skin.midColor, 1.0);
  const mInner = makeMat(0.55, skin.innerColor, 1.45);
  const mMist = makeMat(0.3, skin.particleColor, 0.45);

  const outerMesh = new THREE.Mesh(sharedCones![0], mOuter);
  const midMesh = new THREE.Mesh(sharedCones![1], mMid);
  const innerMesh = new THREE.Mesh(sharedCones![2], mInner);
  const mistMesh = new THREE.Mesh(sharedCones![3], mMist);
  mistMesh.renderOrder = 5;
  outerMesh.renderOrder = 6;
  midMesh.renderOrder = 8;
  innerMesh.renderOrder = 9;

  tiltGroup.add(mistMesh);
  tiltGroup.add(outerMesh);
  tiltGroup.add(midMesh);
  tiltGroup.add(innerMesh);

  // Astra painted funnel billboard — main cartoon body over the 3D swirl layers.
  // Lives on root (unscaled) and is sized per-frame in updateTornadoRig.
  const funnelSpriteMat = new THREE.SpriteMaterial({
    map: getFunnelTexture(),
    color: funnelTint(skin),
    transparent: true,
    opacity: 0.97,
    depthWrite: false,
  });
  const funnelSprite = new THREE.Sprite(funnelSpriteMat);
  funnelSprite.center.set(0.5, 0.5);
  funnelSprite.renderOrder = 7;
  root.add(funnelSprite);

  // Astra dust ring swirling on the ground under the funnel.
  const dustRingMat = new THREE.MeshBasicMaterial({
    map: getDustRingTexture(),
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const dustRingMesh = new THREE.Mesh(sharedDecalGeo!, dustRingMat);
  dustRingMesh.position.y = 0.2;
  dustRingMesh.renderOrder = 2;
  root.add(dustRingMesh);

  // Astra golden aura ground glow (Lv4+; rainbow-cycled at Lv5).
  const auraGlowMat = new THREE.MeshBasicMaterial({
    map: getGoldenAuraTexture(),
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const auraGlowMesh = new THREE.Mesh(sharedDecalGeo!, auraGlowMat);
  auraGlowMesh.position.y = 0.3;
  auraGlowMesh.renderOrder = 3;
  auraGlowMesh.visible = skinLevel >= 4;
  root.add(auraGlowMesh);

  // 3 wind streaks spiralling around the funnel body (v1 graphics pass)
  const streakGroup = new THREE.Group();
  const streakMats: THREE.MeshBasicMaterial[] = [];
  for (let s = 0; s < 3; s++) {
    const sm = new THREE.MeshBasicMaterial({
      color: new THREE.Color(skin.particleColor),
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    });
    const streak = new THREE.Mesh(sharedStreakGeo!, sm);
    streak.position.y = 0.3 + s * 0.26;
    streak.rotation.y = (s / 3) * Math.PI * 2;
    streak.scale.setScalar(0.72 + s * 0.16);
    streak.renderOrder = 10;
    streakGroup.add(streak);
    streakMats.push(sm);
  }
  tiltGroup.add(streakGroup);

  // Ground spiral decal
  const decalMat = new THREE.MeshBasicMaterial({
    map: getSpiralDecalTexture(skinId),
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const decalMesh = new THREE.Mesh(sharedDecalGeo!, decalMat);
  decalMesh.position.y = 0.22;
  decalMesh.renderOrder = 2;
  root.add(decalMesh);

  // Dark ground-scorch swirl under the funnel (counter-rotating, wider)
  const scorchMat = new THREE.MeshBasicMaterial({
    map: getSpiralDecalTexture(skinId),
    color: new THREE.Color('#292524'),
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const scorchMesh = new THREE.Mesh(sharedDecalGeo!, scorchMat);
  scorchMesh.position.y = 0.14;
  scorchMesh.renderOrder = 1;
  root.add(scorchMesh);

  // Mist ring
  const mistMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(skin.particleColor),
    transparent: true,
    opacity: skin.hasMistRing ? 0.55 : 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const mistRing = new THREE.Mesh(sharedRingGeo!, mistMat);
  mistRing.position.y = 0.34;
  mistRing.renderOrder = 3;
  root.add(mistRing);

  // Player glowing base ring
  let playerRing: THREE.Mesh | null = null;
  if (isPlayer) {
    const pRingMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#fef08a'),
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    playerRing = new THREE.Mesh(sharedRingGeo!, pRingMat);
    playerRing.position.y = 0.28;
    playerRing.renderOrder = 4;
    root.add(playerRing);
  }

  // --- Lv4 Cosmetic: Glowing Aura Ring floating around base ---
  const auraMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(skin.auraColor),
    transparent: true,
    opacity: 0.85,
  });
  const auraRing = new THREE.Mesh(sharedAuraGeo!, auraMat);
  auraRing.position.y = 0.72;
  auraRing.visible = skinLevel >= 4;
  root.add(auraRing);

  // --- Lv5 Cosmetic: Rotating Crown Emblem floating at funnel top ---
  const crownGroup = new THREE.Group();
  const crownMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(skin.crownColor),
    emissive: new THREE.Color(skin.crownColor),
    emissiveIntensity: 0.6,
    roughness: 0.22,
    metalness: 0.8,
  });
  const band = new THREE.Mesh(sharedCrownBandGeo!, crownMat);
  crownGroup.add(band);
  for (let s = 0; s < 6; s++) {
    const ang = (s / 6) * Math.PI * 2;
    const spike = new THREE.Mesh(sharedCrownSpikeGeo!, crownMat);
    spike.position.set(Math.cos(ang) * 0.72, 0.04, Math.sin(ang) * 0.72);
    crownGroup.add(spike);
  }
  crownGroup.position.set(0, 1.04, 0);
  crownGroup.visible = skinLevel >= 4;
  tiltGroup.add(crownGroup);

  // --- Lv3 (6 particles) & Lv5 (12 richer particles) Cosmetic Orbiting Energy ---
  const orbitBonusGroup = new THREE.Group();
  const orbitBonusItems: TornadoRig['orbitBonusItems'] = [];
  for (let i = 0; i < ORBIT_BONUS_COUNT; i++) {
    const minLvl = i < 6 ? 3 : 5;
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(i % 2 === 0 ? skin.particleColor : skin.auraColor),
      transparent: true,
      opacity: 0.92,
    });
    const mesh = new THREE.Mesh(sharedSparkGeo!, mat);
    mesh.visible = skinLevel >= minLvl;
    orbitBonusGroup.add(mesh);
    orbitBonusItems.push({
      mesh,
      mat,
      angle: (i / ORBIT_BONUS_COUNT) * Math.PI * 2,
      heightFrac: 0.35 + (i % 4) * 0.16,
      radius: 0.78 + (i % 3) * 0.22,
      speed: minLvl === 5 ? 5.2 : 3.8,
      minLvl,
    });
  }
  tiltGroup.add(orbitBonusGroup);

  // Dust cloud ring
  const dustGroup = new THREE.Group();
  const dustMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(skin.dustColor),
    roughness: 0.92,
    flatShading: true,
    transparent: true,
    opacity: 0.92,
  });
  const dustMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < DUST_COUNT; i++) {
    const m = new THREE.Mesh(sharedDustGeo!, dustMat);
    const a = (i / DUST_COUNT) * Math.PI * 2;
    m.position.set(Math.cos(a) * 0.42, 0.2, Math.sin(a) * 0.42);
    dustGroup.add(m);
    dustMeshes.push(m);
  }
  root.add(dustGroup);

  // Constant orbiting debris — denser, mixed shapes (leaf / chunk / shard)
  const debrisGroup = new THREE.Group();
  const debrisMeshes: TornadoRig['debrisMeshes'] = [];
  const debrisPalette = ['#7c5c3e', '#f8fafc', '#4ade80', '#fbbf24', '#94a3b8', '#f97316'];
  const debrisGeos = [sharedDebrisLeafGeo!, sharedDebrisChunkGeo!, sharedSparkGeo!];
  for (let i = 0; i < ORBIT_DEBRIS_COUNT; i++) {
    const dMat = new THREE.MeshStandardMaterial({
      color: debrisPalette[i % debrisPalette.length],
      roughness: 0.8,
      flatShading: true,
    });
    const mesh = new THREE.Mesh(debrisGeos[i % debrisGeos.length], dMat);
    debrisGroup.add(mesh);
    debrisMeshes.push({
      mesh,
      angle: (i / ORBIT_DEBRIS_COUNT) * Math.PI * 2,
      heightFrac: 0.18 + (i % 5) * 0.16,
      radiusMul: 0.44 + (i % 4) * 0.16,
      speed: 3.6 + (i % 4) * 1.05,
      tumble: 2.8 + (i % 3) * 1.5,
    });
  }
  tiltGroup.add(debrisGroup);

  // Skin-specific FX particles
  const fxParticles: TornadoRig['fxParticles'] = [];
  for (let i = 0; i < FX_PARTICLE_COUNT; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(i % 2 === 0 ? skin.particleColor : skin.particleSecondary),
      transparent: true,
      opacity: 0.88,
    });
    const mesh = new THREE.Mesh(sharedSparkGeo!, mat);
    tiltGroup.add(mesh);
    fxParticles.push({
      mesh,
      mat,
      phase: i / FX_PARTICLE_COUNT,
      speed: 0.45 + (i % 4) * 0.12,
      radius: 0.4 + (i % 3) * 0.2,
      angle: (i / FX_PARTICLE_COUNT) * Math.PI * 2,
    });
  }

  // Keep one pointLight node ready so switching skins never recompiles shader programs
  const lightningLight = new THREE.PointLight(
    skin.pointLightColor ?? '#ff7b29',
    skin.hasPointLight ? 16 : 0,
    20,
    1.6,
  );
  lightningLight.position.set(0, 1.2, 0);
  lightningLight.visible = skin.hasPointLight;
  root.add(lightningLight);

  // Internal lightning bolt mesh for Night skin
  const boltMat = new THREE.MeshBasicMaterial({
    color: '#e9d5ff',
    transparent: true,
    opacity: 0,
  });
  const lightningBolt = new THREE.Mesh(sharedBoltGeo!, boltMat);
  lightningBolt.visible = false;
  tiltGroup.add(lightningBolt);

  const rig: TornadoRig = {
    root,
    tiltGroup,
    funnelLayers: [outerMesh, midMesh, innerMesh, mistMesh],
    funnelMats: [mOuter, mMid, mInner, mMist],
    streakGroup,
    streakMats,
    decalMesh,
    decalMat,
    scorchMesh,
    scorchMat,
    playerRing,
    funnelSprite,
    funnelSpriteMat,
    dustRingMesh,
    dustRingMat,
    auraGlowMesh,
    auraGlowMat,
    mistRing,
    mistMat,
    auraRing,
    auraMat,
    crownGroup,
    crownMat,
    crownScaleMul: skinLevel >= 5 ? 1 : 0.8,
    orbitBonusGroup,
    orbitBonusItems,
    dustGroup,
    dustMeshes,
    debrisGroup,
    debrisMeshes,
    fxParticles,
    lightningLight,
    lightningBolt,
    lightningTimer: 1.5 + Math.random() * 2.5,
    skinId,
    skinLevel,
    skin,
    setLevel(level: number) {
      rig.skinLevel = level;
      rig.auraGlowMesh.visible = level >= 4;
      rig.auraRing.visible = level >= 4;
      rig.crownGroup.visible = level >= 4;
      rig.crownScaleMul = level >= 5 ? 1 : 0.8;
      rig.orbitBonusItems.forEach((it) => {
        it.mesh.visible = level >= it.minLvl;
      });
    },
    setSkin(newId: SkinId, level?: number) {
      const next = SKIN_BY_ID[newId];
      rig.skinId = newId;
      rig.skin = next;
      const lvl = level ?? rig.skinLevel;
      const tex = getSwirlTexture(newId);
      const cols = [next.outerColor, next.midColor, next.innerColor, next.particleColor];
      const boosts = [0.7, 1.0, 1.45, 0.45];
      rig.streakMats.forEach((m) => m.color.set(next.particleColor));
      rig.funnelMats.forEach((mat, idx) => {
        mat.map = tex;
        mat.color.set(cols[idx]);
        mat.emissive.set(next.emissiveColor);
        mat.emissiveIntensity = next.emissiveIntensity * boosts[idx];
        mat.roughness = next.hasMistRing ? 0.25 : 0.65;
        mat.needsUpdate = true;
      });
      rig.decalMat.map = getSpiralDecalTexture(newId);
      rig.decalMat.needsUpdate = true;
      rig.scorchMat.map = getSpiralDecalTexture(newId);
      rig.scorchMat.needsUpdate = true;
      rig.mistMat.color.set(next.particleColor);
      rig.mistMat.opacity = next.hasMistRing ? 0.55 : 0.0;
      rig.funnelSpriteMat.color.copy(funnelTint(next));
      rig.auraMat.color.set(next.auraColor);
      rig.crownMat.color.set(next.crownColor);
      rig.crownMat.emissive.set(next.crownColor);
      dustMat.color.set(next.dustColor);
      rig.fxParticles.forEach((p, idx) => {
        p.mat.color.set(idx % 2 === 0 ? next.particleColor : next.particleSecondary);
      });
      rig.orbitBonusItems.forEach((it, idx) => {
        it.mat.color.set(idx % 2 === 0 ? next.particleColor : next.auraColor);
      });
      if (rig.lightningLight) {
        rig.lightningLight.visible = next.hasPointLight || lvl >= 4;
        rig.lightningLight.color.set(next.pointLightColor ?? next.auraColor);
        rig.lightningLight.intensity = next.hasPointLight ? 16 : lvl >= 4 ? 12 : 0;
      }
      if (rig.lightningBolt && !next.hasLightning) {
        rig.lightningBolt.visible = false;
      }
      rig.setLevel(lvl);
    },
  };

  return rig;
}

/** Animates a TornadoRig per frame without allocations. */
export function updateTornadoRig(
  rig: TornadoRig,
  t: number,
  dt: number,
  height: number,
  radius: number,
  suctionRadius: number,
  vx: number,
  vz: number,
  isPlayer: boolean,
  reducedFx = false,
): void {
  const skin = rig.skin;
  const speed = Math.hypot(vx, vz);
  const speedNorm = Math.min(1, speed / 26);

  rig.funnelLayers[0].rotation.y += dt * (5.6 + speedNorm * 3.0);
  rig.funnelLayers[1].rotation.y -= dt * (8.6 + speedNorm * 3.8);
  rig.funnelLayers[2].rotation.y += dt * (13.0 + speedNorm * 4.6);
  rig.funnelLayers[3].rotation.y -= dt * (3.4 + speedNorm * 2.0);
  rig.streakGroup.rotation.y -= dt * (7.5 + speedNorm * 3.0);
  rig.streakGroup.children.forEach((st, i) => {
    st.position.y = 0.3 + i * 0.26 + Math.sin(t * 3.2 + i * 2.1) * 0.03;
  });

  const coneRadius = Math.max(1.2, radius * 0.62);
  rig.tiltGroup.scale.set(coneRadius, height, coneRadius);

  const leanAmount = 0.24 * speedNorm;
  const targetRotX = (vz / 28) * leanAmount + Math.sin(t * 3.1) * 0.045;
  const targetRotZ = -(vx / 28) * leanAmount + Math.cos(t * 2.6) * 0.045;
  rig.tiltGroup.rotation.x += (targetRotX - rig.tiltGroup.rotation.x) * Math.min(1, dt * 8);
  rig.tiltGroup.rotation.z += (targetRotZ - rig.tiltGroup.rotation.z) * Math.min(1, dt * 8);

  rig.funnelLayers[0].position.x = Math.sin(t * 4.4) * 0.03;
  rig.funnelLayers[1].position.z = Math.cos(t * 5.2) * 0.025;

  const decalScale = suctionRadius * 2.05;
  rig.decalMesh.scale.set(decalScale, 1, decalScale);
  rig.decalMesh.rotation.y += dt * 2.4;
  const scorchScale = suctionRadius * 2.9;
  rig.scorchMesh.scale.set(scorchScale, 1, scorchScale);
  rig.scorchMesh.rotation.y -= dt * 1.5;
  rig.scorchMat.opacity = 0.3 + Math.min(0.16, speedNorm * 0.16);

  // Astra funnel billboard: sized to the funnel, gentle sway for a swirl feel.
  const funnelH = height * 1.04;
  const funnelW = Math.max(2.6, coneRadius * 2.55);
  rig.funnelSprite.scale.set(funnelW, funnelH, 1);
  rig.funnelSprite.position.set(0, funnelH * 0.5, 0);
  rig.funnelSpriteMat.rotation = Math.sin(t * 2.3) * 0.045;
  rig.funnelSpriteMat.opacity = reducedFx ? 0.92 : 1.0;

  // Astra dust ring counter-rotating under the funnel.
  const dustScale = suctionRadius * 2.7;
  rig.dustRingMesh.scale.set(dustScale, 1, dustScale);
  rig.dustRingMesh.rotation.y -= dt * (2.6 + speedNorm * 1.6);
  rig.dustRingMat.opacity = 0.78 + Math.min(0.16, speedNorm * 0.16);

  // Astra golden aura glow (Lv4+; Lv5 cycles rainbow over the gold art).
  if (rig.auraGlowMesh.visible) {
    const glowPulse = 1 + Math.sin(t * 3.6) * 0.09;
    const glowScale = radius * 2.5 * glowPulse;
    rig.auraGlowMesh.scale.set(glowScale, 1, glowScale);
    rig.auraGlowMesh.rotation.y += dt * 1.15;
    rig.auraGlowMat.opacity = 0.72 + Math.sin(t * 4.4) * 0.14;
    if (skin.isRainbow || rig.skinLevel >= 5) {
      rig.auraGlowMat.color.setHSL((t * 0.4) % 1, 0.9, 0.72);
    } else {
      rig.auraGlowMat.color.set('#ffffff');
    }
  }

  const mistPulse = 1 + Math.sin(t * 3.5) * 0.08;
  rig.mistRing.scale.set(radius * 1.15 * mistPulse, 1, radius * 1.15 * mistPulse);
  if (rig.playerRing) {
    const pPulse = 1 + Math.sin(t * 5) * 0.05;
    rig.playerRing.scale.set(suctionRadius * 0.92 * pPulse, 1, suctionRadius * 0.92 * pPulse);
  }

  // Lv4+ glowing aura ring animation (Lv5: rainbow aura on every skin)
  if (rig.auraRing.visible) {
    const ap = 1 + Math.sin(t * 4.2) * 0.12;
    rig.auraRing.scale.set(radius * 0.92 * ap, 1, radius * 0.92 * ap);
    rig.auraRing.position.y = 0.6 + Math.sin(t * 3.0) * 0.25;
    if (skin.isRainbow || rig.skinLevel >= 5) {
      rig.auraMat.color.setHSL((t * 0.45) % 1, 0.95, 0.68);
    }
  }

  // Lv4+ floating crown emblem animation (full size + rainbow at Lv5)
  if (rig.crownGroup.visible) {
    rig.crownGroup.rotation.y += dt * 2.8;
    const invH = 1 / Math.max(0.5, height);
    const invR = 1 / Math.max(0.5, coneRadius);
    const cs = Math.max(1.2, coneRadius * 0.92) * rig.crownScaleMul;
    rig.crownGroup.scale.set(cs * invR, cs * invH, cs * invR);
    rig.crownGroup.position.y = 1.04 + Math.sin(t * 4.0) * 0.04;
    if (skin.isRainbow || rig.skinLevel >= 5) {
      rig.crownMat.color.setHSL((t * 0.35 + 0.12) % 1, 0.9, 0.68);
      rig.crownMat.emissive.setHSL((t * 0.35 + 0.12) % 1, 0.9, 0.55);
    }
  }

  // Lv3+ / Lv5+ orbiting bonus particles
  if (rig.skinLevel >= 3) {
    const invH = 1 / Math.max(0.5, height);
    const invR = 1 / Math.max(0.5, coneRadius);
    for (let i = 0; i < rig.orbitBonusItems.length; i++) {
      const it = rig.orbitBonusItems[i];
      if (rig.skinLevel < it.minLvl) {
        it.mesh.visible = false;
        continue;
      }
      it.mesh.visible = !reducedFx || i % 2 === 0;
      if (!it.mesh.visible) continue;
      it.angle += dt * it.speed;
      const rr = it.radius * (0.65 + it.heightFrac * 0.55);
      it.mesh.position.set(
        Math.cos(it.angle) * rr,
        it.heightFrac + Math.sin(t * 4 + i) * 0.06,
        Math.sin(it.angle) * rr,
      );
      const sz = (rig.skinLevel >= 5 ? 1.45 : 1.15) * (0.6 + radius * 0.085);
      it.mesh.scale.set(sz * invR, sz * invH, sz * invR);
      it.mesh.rotation.x += dt * 4;
      it.mesh.rotation.y += dt * 5;
      if (skin.isRainbow || rig.skinLevel >= 5) {
        it.mat.color.setHSL((t * 0.6 + i * 0.1) % 1, 0.95, 0.68);
      }
    }
  }

  // Dust cloud ring
  rig.dustGroup.rotation.y += dt * 3.8;
  const dustBaseR = radius * 0.48;
  for (let i = 0; i < rig.dustMeshes.length; i++) {
    const m = rig.dustMeshes[i];
    m.visible = !reducedFx || i % 2 === 0;
    if (!m.visible) continue;
    const a = (i / rig.dustMeshes.length) * Math.PI * 2;
    const bob = Math.sin(t * 5.5 + i * 1.2) * 0.25;
    m.position.set(
      Math.cos(a) * (dustBaseR + bob * 0.4),
      0.28 + Math.max(0, bob) * 0.7,
      Math.sin(a) * (dustBaseR + bob * 0.4),
    );
    const s = Math.max(0.7, radius * 0.44) * (0.85 + Math.sin(t * 6 + i) * 0.2);
    m.scale.setScalar(s);
    m.rotation.x += dt * 1.8;
    m.rotation.y += dt * 2.2;
  }

  // Orbiting debris
  for (let i = 0; i < rig.debrisMeshes.length; i++) {
    const d = rig.debrisMeshes[i];
    d.mesh.visible = !reducedFx || i % 2 === 0;
    if (!d.mesh.visible) continue;
    d.angle += dt * d.speed;
    const rr = d.radiusMul * (0.45 + d.heightFrac * 0.85);
    d.mesh.position.set(
      Math.cos(d.angle) * rr,
      d.heightFrac + Math.sin(t * 2 + i) * 0.04,
      Math.sin(d.angle) * rr,
    );
    d.mesh.rotation.x += dt * d.tumble;
    d.mesh.rotation.y += dt * d.tumble * 1.2;
    const invH = 1 / Math.max(0.5, height);
    const invR = 1 / Math.max(0.5, coneRadius);
    const s = Math.min(1.6, 0.7 + radius * 0.08);
    d.mesh.scale.set(s * invR, s * invH, s * invR);
  }

  // Skin FX particles
  for (let i = 0; i < rig.fxParticles.length; i++) {
    const p = rig.fxParticles[i];
    p.mesh.visible = !reducedFx || i < 5;
    if (!p.mesh.visible) continue;
    p.phase = (p.phase + dt * p.speed) % 1;
    p.angle += dt * (skin.hasMistRing ? 4.2 : 3.2);
    const invH = 1 / Math.max(0.5, height);
    const invR = 1 / Math.max(0.5, coneRadius);

    if (skin.hasMistRing) {
      const arcR = 0.25 + p.phase * 1.35;
      const arcY = Math.sin(p.phase * Math.PI) * 0.42;
      p.mesh.position.set(Math.cos(p.angle) * arcR, arcY + 0.05, Math.sin(p.angle) * arcR);
    } else if (skin.hasFlameFlicker) {
      const rr = 0.25 + p.phase * 0.85;
      p.mesh.position.set(Math.cos(p.angle) * rr, p.phase * 1.05, Math.sin(p.angle) * rr);
    } else {
      const rr = 0.28 + p.phase * 0.78;
      p.mesh.position.set(Math.cos(p.angle) * rr, p.phase * 0.96, Math.sin(p.angle) * rr);
    }
    const sz = (1 - p.phase * 0.55) * (isPlayer ? 1.15 : 0.9) * (0.65 + radius * 0.09);
    p.mesh.scale.set(sz * invR, sz * invH, sz * invR);
    p.mesh.rotation.y += dt * 4;
    if (skin.isRainbow) {
      p.mat.color.setHSL((t * 0.55 + i * 0.14) % 1, 0.95, 0.65);
    }
  }

  if (skin.isRainbow) {
    const h = (t * 0.28) % 1;
    rig.funnelMats[0].color.setHSL(h, 0.92, 0.66);
    rig.funnelMats[1].color.setHSL((h + 0.33) % 1, 0.92, 0.64);
    rig.funnelMats[2].color.setHSL((h + 0.66) % 1, 0.95, 0.72);
    rig.funnelMats[3].color.setHSL((h + 0.15) % 1, 0.85, 0.75);
    rig.streakMats.forEach((m, i) => m.color.setHSL((h + i * 0.2) % 1, 0.9, 0.72));
    rig.funnelMats[0].emissive.setHSL(h, 0.9, 0.55);
  }

  if (skin.hasFlameFlicker && rig.lightningLight) {
    rig.lightningLight.intensity = 15 + Math.sin(t * 22) * 5 + Math.cos(t * 37) * 3;
    rig.lightningLight.position.y = Math.max(2, height * 0.22);
  } else if (skin.hasLightning && rig.lightningBolt && rig.lightningLight) {
    rig.lightningTimer -= dt;
    if (rig.lightningTimer <= 0) {
      rig.lightningTimer = 2.0 + Math.random() * 2.8;
      rig.lightningBolt.visible = true;
      rig.lightningBolt.rotation.y = Math.random() * Math.PI * 2;
      (rig.lightningBolt.material as THREE.MeshBasicMaterial).opacity = 1;
      rig.lightningLight.intensity = 42;
    } else {
      const mat = rig.lightningBolt.material as THREE.MeshBasicMaterial;
      if (mat.opacity > 0.02) {
        mat.opacity *= Math.pow(0.01, dt);
        rig.lightningLight.intensity = 14 + mat.opacity * 28;
      } else {
        rig.lightningBolt.visible = false;
        rig.lightningLight.intensity = 14;
      }
    }
  }
}

// ============================================================================
// 5 STORM-CHASER ARMORED VEHICLES (clean-room sculpted from reference shapes)
// Zero real brand names or logos. Facing -Z, wheels strictly at Y = 0.
// ============================================================================

export interface StormChaserRig {
  root: THREE.Group;
  anemometerGroup: THREE.Group | null;
  radarDomeGroup: THREE.Group | null;
  wheels: THREE.Mesh[];
  beaconMat: THREE.MeshBasicMaterial;
  variant: number;
}

export function createStormChaserMesh(variant = 0): StormChaserRig {
  const v = ((variant % 5) + 5) % 5;
  const root = new THREE.Group();
  const wheels: THREE.Mesh[] = [];
  let anemometerGroup: THREE.Group | null = null;
  let radarDomeGroup: THREE.Group | null = null;

  const tireMat = new THREE.MeshStandardMaterial({color: '#18181b', roughness: 0.9});
  const rimMat = new THREE.MeshStandardMaterial({color: '#9ca3af', roughness: 0.35, metalness: 0.7});
  const glassMat = new THREE.MeshStandardMaterial({color: '#0f172a', roughness: 0.14, metalness: 0.85});
  const glassLightMat = new THREE.MeshStandardMaterial({color: '#e2e8f0', roughness: 0.25, metalness: 0.4});
  const grilleMat = new THREE.MeshStandardMaterial({color: '#111827', roughness: 0.72, metalness: 0.5});
  const accentRedMat = new THREE.MeshStandardMaterial({color: '#ef4444', roughness: 0.35, metalness: 0.25, emissive: '#7f1d1d', emissiveIntensity: 0.2});
  const accentVioletMat = new THREE.MeshStandardMaterial({color: '#7c3aed', roughness: 0.35, metalness: 0.3});
  const headlightMat = new THREE.MeshBasicMaterial({color: '#fef3c7'});
  const amberMat = new THREE.MeshBasicMaterial({color: '#f59e0b'});
  const beaconMat = new THREE.MeshBasicMaterial({color: '#ef4444'});

  const addWheelPair = (wx: number, wz: number, r = 0.62, archMat?: THREE.Material) => {
    const wg = new THREE.CylinderGeometry(r, r, 0.48, 12);
    wg.rotateZ(Math.PI / 2);
    const rg = new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.51, 8);
    rg.rotateZ(Math.PI / 2);
    [-wx, wx].forEach((side) => {
      const w = new THREE.Mesh(wg, tireMat);
      w.position.set(side, r, wz);
      w.castShadow = true;
      root.add(w);
      const rim = new THREE.Mesh(rg, rimMat);
      rim.position.set(side, r, wz);
      root.add(rim);
      wheels.push(w);
      if (archMat) {
        const fender = new THREE.Mesh(
          new THREE.CylinderGeometry(r + 0.16, r + 0.16, 0.58, 10, 1, false, 0, Math.PI),
          archMat,
        );
        fender.rotation.z = Math.PI / 2;
        fender.rotation.x = Math.PI / 2;
        fender.position.set(side, r + 0.08, wz);
        root.add(fender);
      }
    });
  };

  const addAnemometerMast = (yBase: number, zPos: number, mastMat: THREE.Material, forked: boolean) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 2.35, 8), mastMat);
    pole.position.set(0, yBase + 1.15, zPos);
    root.add(pole);

    const aGroup = new THREE.Group();
    if (forked) {
      const cross = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.15, 0.15), mastMat);
      cross.position.set(0, yBase + 2.25, zPos);
      root.add(cross);
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.56, 8), grilleMat);
      pod.position.set(-1.12, yBase + 2.6, zPos);
      root.add(pod);
      aGroup.position.set(1.12, yBase + 2.68, zPos);
    } else {
      aGroup.position.set(0, yBase + 2.5, zPos);
    }
    const hub = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.65), grilleMat);
    aGroup.add(hub);
    for (let b = 0; b < 4; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 0.08), grilleMat);
      blade.position.set(0, 0, -0.32);
      blade.rotation.z = (b * Math.PI) / 2;
      aGroup.add(blade);
    }
    root.add(aGroup);
    return aGroup;
  };

  if (v === 0) {
    // Variant 0: White/Grey Dome Radar Armored Chaser
    const armorLight = new THREE.MeshStandardMaterial({color: '#d8dee9', roughness: 0.42, metalness: 0.35});
    const armorMid = new THREE.MeshStandardMaterial({color: '#b8c2cf', roughness: 0.48, metalness: 0.32});
    const armorDark = new THREE.MeshStandardMaterial({color: '#1e242e', roughness: 0.55, metalness: 0.45});
    const shape = new THREE.Shape();
    shape.moveTo(-4.3, 0.55);
    shape.lineTo(3.9, 0.5);
    shape.lineTo(4.45, 0.68);
    shape.lineTo(3.6, 1.52);
    shape.lineTo(1.75, 1.85);
    shape.lineTo(0.45, 2.75);
    shape.lineTo(-2.3, 2.72);
    shape.lineTo(-3.95, 1.98);
    shape.lineTo(-4.45, 1.1);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {depth: 3.1, bevelEnabled: true, bevelThickness: 0.32, bevelSize: 0.16, bevelSegments: 3});
    geo.translate(0, 0, -1.55);
    geo.rotateY(Math.PI / 2);
    const body = new THREE.Mesh(geo, armorLight);
    body.castShadow = true;
    root.add(body);

    const skirt = new THREE.Mesh(new THREE.BoxGeometry(3.68, 0.65, 7.6), armorDark);
    skirt.position.set(0, 0.78, 0.2);
    root.add(skirt);

    const grille = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.78, 0.18), grilleMat);
    grille.position.set(0, 1.18, -4.18);
    grille.rotation.x = -0.35;
    root.add(grille);

    const ws = new THREE.Mesh(new THREE.BoxGeometry(2.86, 1.25, 0.18), glassMat);
    ws.position.set(0, 2.34, -1.16);
    ws.rotation.x = -0.92;
    root.add(ws);

    [-1.35, 1.35].forEach((side) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.14), headlightMat);
      hl.position.set(side, 1.16, -4.15);
      root.add(hl);
    });

    addWheelPair(1.78, -2.45, 0.62, armorMid);
    addWheelPair(1.78, 2.35, 0.62, armorMid);

    // Radar Dome Cupola
    radarDomeGroup = new THREE.Group();
    radarDomeGroup.position.set(0, 2.86, 0.38);
    radarDomeGroup.add(new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.62, 0.45, 16), armorMid));
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.22, 0.58, 10), armorLight);
    cup.position.y = 0.45;
    radarDomeGroup.add(cup);
    const cupGlass = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.12, 0.38, 10), glassMat);
    cupGlass.position.y = 0.5;
    radarDomeGroup.add(cupGlass);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), beaconMat);
    beacon.position.y = 0.96;
    radarDomeGroup.add(beacon);
    root.add(radarDomeGroup);

    anemometerGroup = addAnemometerMast(2.95, 2.95, armorLight, true);

    [[-2.08, -3.55], [2.08, -3.55], [-2.08, 2.95], [2.08, 2.95]].forEach(([sx, sz]) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.35, 0.22), armorLight);
      post.position.set(sx, 1.38, sz);
      root.add(post);
      const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.54, 0.38), accentRedMat);
      clamp.position.set(sx, 2.68, sz);
      root.add(clamp);
    });
  } else if (v === 1) {
    // Variant 1: Dark Matte Sloped Wedge Interceptor SUV
    const darkMat = new THREE.MeshStandardMaterial({color: '#1e293b', roughness: 0.52, metalness: 0.4});
    const trimMat = new THREE.MeshStandardMaterial({color: '#ef4444', roughness: 0.4});
    const shape = new THREE.Shape();
    shape.moveTo(-4.1, 0.52);
    shape.lineTo(4.2, 0.52);
    shape.lineTo(3.2, 1.85);
    shape.lineTo(1.2, 2.95);
    shape.lineTo(-2.8, 2.95);
    shape.lineTo(-4.1, 1.55);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {depth: 3.1, bevelEnabled: true, bevelThickness: 0.24, bevelSize: 0.14, bevelSegments: 2});
    geo.translate(0, 0, -1.55);
    geo.rotateY(Math.PI / 2);
    const body = new THREE.Mesh(geo, darkMat);
    body.castShadow = true;
    root.add(body);

    // Light armored windows
    const ws = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.15, 0.16), glassLightMat);
    ws.position.set(0, 2.4, -2.02);
    ws.rotation.x = -0.68;
    root.add(ws);
    [-1.78, 1.78].forEach((side) => {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.65, 2.8), glassLightMat);
      sw.position.set(side, 2.28, 0.2);
      root.add(sw);
      const redBar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.4, 8), trimMat);
      redBar.position.set(side * 1.12, 1.75, -1.9);
      redBar.rotation.z = side > 0 ? 0.18 : -0.18;
      root.add(redBar);
    });
    // Hazard trim strip along bottom skirt
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.26, 8.2), trimMat);
    bumper.position.set(0, 0.62, 0);
    root.add(bumper);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), beaconMat);
    beacon.position.set(0, 3.22, -0.3);
    root.add(beacon);

    addWheelPair(1.72, -2.35, 0.64, darkMat);
    addWheelPair(1.72, 2.2, 0.64, darkMat);
    anemometerGroup = addAnemometerMast(3.0, 2.75, rimMat, false);
  } else if (v === 2) {
    // Variant 2: Low Stealth Triangular Armor Wedge
    const stealthMat = new THREE.MeshStandardMaterial({color: '#0f172a', roughness: 0.42, metalness: 0.55});
    const shape = new THREE.Shape();
    shape.moveTo(-4.4, 0.38);
    shape.lineTo(4.6, 0.38);
    shape.lineTo(2.4, 1.45);
    shape.lineTo(0.2, 2.75);
    shape.lineTo(-1.3, 2.55);
    shape.lineTo(-3.9, 1.05);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {depth: 3.6, bevelEnabled: true, bevelThickness: 0.22, bevelSize: 0.14, bevelSegments: 2});
    geo.translate(0, 0, -1.8);
    geo.rotateY(Math.PI / 2);
    const body = new THREE.Mesh(geo, stealthMat);
    body.castShadow = true;
    root.add(body);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.25, 0.16), glassLightMat);
    canopy.position.set(0, 2.08, -1.25);
    canopy.rotation.x = -0.82;
    root.add(canopy);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), beaconMat);
    beacon.position.set(0, 2.95, 0.2);
    root.add(beacon);

    addWheelPair(1.88, -2.0, 0.58);
    addWheelPair(1.88, 2.4, 0.58);
  } else if (v === 3) {
    // Variant 3: Slate-Grey Armored Research Pickup
    const slateMat = new THREE.MeshStandardMaterial({color: '#94a3b8', roughness: 0.46, metalness: 0.3});
    const darkTrim = new THREE.MeshStandardMaterial({color: '#334155', roughness: 0.6});
    const shape = new THREE.Shape();
    shape.moveTo(-4.1, 0.55);
    shape.lineTo(4.2, 0.55);
    shape.lineTo(3.9, 1.55);
    shape.lineTo(1.8, 1.95);
    shape.lineTo(1.1, 3.05);
    shape.lineTo(-2.4, 3.05);
    shape.lineTo(-3.9, 1.75);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {depth: 3.1, bevelEnabled: true, bevelThickness: 0.26, bevelSize: 0.14, bevelSegments: 2});
    geo.translate(0, 0, -1.55);
    geo.rotateY(Math.PI / 2);
    const body = new THREE.Mesh(geo, slateMat);
    body.castShadow = true;
    root.add(body);

    const ws = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.05, 0.18), glassMat);
    ws.position.set(0, 2.52, -1.45);
    ws.rotation.x = -0.55;
    root.add(ws);
    [-1.78, 1.78].forEach((side) => {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 2.35), glassMat);
      sw.position.set(side, 2.42, 0.4);
      root.add(sw);
      const redPost = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 2.15, 8), accentRedMat);
      redPost.position.set(side * 1.05, 1.55, -3.7);
      root.add(redPost);
    });
    const grille = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 0.18), darkTrim);
    grille.position.set(0, 1.15, -4.15);
    root.add(grille);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), beaconMat);
    beacon.position.set(0, 3.25, 0.5);
    root.add(beacon);

    addWheelPair(1.75, -2.35, 0.68, slateMat);
    addWheelPair(1.75, 2.35, 0.68, slateMat);
  } else {
    // Variant 4: Heavy Ribbed 6-Wheel Plow Chaser (dark + violet anchor pods)
    const heavyMat = new THREE.MeshStandardMaterial({color: '#1f2937', roughness: 0.5, metalness: 0.45});
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.8, 7.6), heavyMat);
    body.position.set(0, 1.45, 0.2);
    body.castShadow = true;
    root.add(body);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.05, 3.8), heavyMat);
    cab.position.set(0, 2.7, -0.3);
    root.add(cab);

    const ws = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.72, 0.16), glassMat);
    ws.position.set(0, 2.72, -2.25);
    ws.rotation.x = -0.25;
    root.add(ws);

    // Wide V-wedge nose plow with bold red chevron stripe
    const plowLeft = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.25, 0.36), heavyMat);
    plowLeft.position.set(-0.88, 0.98, -4.0);
    plowLeft.rotation.y = 0.42;
    root.add(plowLeft);
    const plowRight = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.25, 0.36), heavyMat);
    plowRight.position.set(0.88, 0.98, -4.0);
    plowRight.rotation.y = -0.42;
    root.add(plowRight);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.24, 0.4), accentRedMat);
    stripe.position.set(0, 1.15, -4.18);
    root.add(stripe);

    [-1.9, 1.9].forEach((side) => {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 2.25, 8), accentVioletMat);
      pod.position.set(side, 1.7, -0.8);
      root.add(pod);
      const pod2 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 2.25, 8), accentVioletMat);
      pod2.position.set(side, 1.7, 2.2);
      root.add(pod2);
    });

    const amberBar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.2, 0.3), amberMat);
    amberBar.position.set(0, 3.3, -1.6);
    root.add(amberBar);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), beaconMat);
    beacon.position.set(0, 3.45, -0.4);
    root.add(beacon);

    // 6 heavy wheels
    addWheelPair(1.75, -2.55, 0.56);
    addWheelPair(1.75, 0.15, 0.56);
    addWheelPair(1.75, 2.65, 0.56);
    anemometerGroup = addAnemometerMast(2.4, 2.95, rimMat, false);
  }

  root.scale.setScalar(1.32);
  return {root, anemometerGroup, radarDomeGroup, wheels, beaconMat, variant: v};
}
