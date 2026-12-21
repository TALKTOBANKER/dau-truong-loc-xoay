// tslint:disable
/* eslint-disable */
import * as THREE from 'three';

// ============================================================================
// STORM-CHASER VEHICLES — 5 sculpted variants modeled from the owner's
// prototype references (faceted armor, sloped hulls, ground spikes, weather
// masts). No logos or brand text. All vehicles face -Z, bottom at Y = 0.
// ============================================================================

export interface StormChaserRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  variant: number;
  wheels: THREE.Group[];
  spinners: THREE.Group[];
  beaconMats: THREE.MeshBasicMaterial[];
  beamMats: THREE.MeshBasicMaterial[];
  dispose: () => void;
}

export const STORM_CHASER_VARIANT_COUNT = 5;

// ---------------------------------------------------------------------------
// Shared materials (module-level, reused by every variant)
// ---------------------------------------------------------------------------
const MAT = {
  armorBlack: new THREE.MeshStandardMaterial({color: '#23262b', roughness: 0.52, metalness: 0.42, flatShading: true}),
  armorBlackSoft: new THREE.MeshStandardMaterial({color: '#2e3238', roughness: 0.58, metalness: 0.38, flatShading: true}),
  armorWhite: new THREE.MeshStandardMaterial({color: '#e8edf3', roughness: 0.4, metalness: 0.3, flatShading: true}),
  armorWhiteMid: new THREE.MeshStandardMaterial({color: '#c3ccd8', roughness: 0.46, metalness: 0.32, flatShading: true}),
  armorGrey: new THREE.MeshStandardMaterial({color: '#9aa3ad', roughness: 0.5, metalness: 0.36, flatShading: true}),
  armorGreyDark: new THREE.MeshStandardMaterial({color: '#6b7480', roughness: 0.54, metalness: 0.4, flatShading: true}),
  trimDark: new THREE.MeshStandardMaterial({color: '#15181d', roughness: 0.6, metalness: 0.45, flatShading: true}),
  trimLight: new THREE.MeshStandardMaterial({color: '#f1f5f9', roughness: 0.35, metalness: 0.25, flatShading: true}),
  glassDark: new THREE.MeshStandardMaterial({color: '#0b1220', roughness: 0.12, metalness: 0.85}),
  glassLight: new THREE.MeshStandardMaterial({color: '#e3f0fc', roughness: 0.18, metalness: 0.3, emissive: '#bcd9f5', emissiveIntensity: 0.3}),
  windowWhite: new THREE.MeshStandardMaterial({color: '#f4f8fc', roughness: 0.35, metalness: 0.1, emissive: '#ffffff', emissiveIntensity: 0.22}),
  red: new THREE.MeshStandardMaterial({color: '#dc2626', roughness: 0.38, metalness: 0.3, emissive: '#7f1d1d', emissiveIntensity: 0.22, flatShading: true}),
  purple: new THREE.MeshStandardMaterial({color: '#7c3aed', roughness: 0.38, metalness: 0.3, emissive: '#4c1d95', emissiveIntensity: 0.25, flatShading: true}),
  steel: new THREE.MeshStandardMaterial({color: '#c7cedb', roughness: 0.3, metalness: 0.78}),
  tire: new THREE.MeshStandardMaterial({color: '#141416', roughness: 0.92}),
  rim: new THREE.MeshStandardMaterial({color: '#aeb6c2', roughness: 0.32, metalness: 0.72}),
  headlight: new THREE.MeshBasicMaterial({color: '#fff3c4'}),
  amber: new THREE.MeshBasicMaterial({color: '#f59e0b'}),
  orangeLamp: new THREE.MeshBasicMaterial({color: '#fb923c'}),
  yellowPlate: new THREE.MeshBasicMaterial({color: '#fde047'}),
};

// ---------------------------------------------------------------------------
// Canvas textures (striped skirt, shark teeth)
// ---------------------------------------------------------------------------
let stripeTex: THREE.CanvasTexture | null = null;
function getStripeTexture(): THREE.CanvasTexture {
  if (stripeTex) return stripeTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#dc2626';
  for (let x = -64; x < 256; x += 42) {
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.lineTo(x + 21, 0);
    ctx.lineTo(x + 42, 0);
    ctx.lineTo(x + 21, 64);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  stripeTex = tex;
  return tex;
}

let lampGlowTex: THREE.CanvasTexture | null = null;
function getLampGlowTexture(): THREE.CanvasTexture {
  if (lampGlowTex) return lampGlowTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, 'rgba(254,243,199,0.95)');
  g.addColorStop(0.35, 'rgba(253,224,71,0.4)');
  g.addColorStop(1, 'rgba(253,224,71,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  lampGlowTex = new THREE.CanvasTexture(c);
  return lampGlowTex;
}

let sharkTex: THREE.CanvasTexture | null = null;
function getSharkTeethTexture(): THREE.CanvasTexture {
  if (sharkTex) return sharkTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 256);
  // Mouth band: red upper gum line sweeping back, white teeth rows
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.moveTo(6, 70);
  ctx.quadraticCurveTo(256, 18, 506, 66);
  ctx.lineTo(506, 104);
  ctx.quadraticCurveTo(256, 56, 6, 108);
  ctx.closePath();
  ctx.fill();
  // Upper teeth (pointing down)
  ctx.fillStyle = '#f8fafc';
  const teeth = 13;
  for (let i = 0; i < teeth; i++) {
    const x = 14 + i * ((512 - 28) / teeth);
    const w = (512 - 28) / teeth;
    const dip = Math.sin((i / (teeth - 1)) * Math.PI) * 26;
    ctx.beginPath();
    ctx.moveTo(x, 96 + dip * 0.4);
    ctx.lineTo(x + w, 96 + dip * 0.4);
    ctx.lineTo(x + w / 2, 168 + dip);
    ctx.closePath();
    ctx.fill();
  }
  // Lower teeth (pointing up, smaller)
  for (let i = 0; i < teeth; i++) {
    const x = 22 + i * ((512 - 44) / teeth);
    const w = (512 - 44) / teeth;
    const dip = Math.sin((i / (teeth - 1)) * Math.PI) * 18;
    ctx.beginPath();
    ctx.moveTo(x, 236 - dip * 0.3);
    ctx.lineTo(x + w, 236 - dip * 0.3);
    ctx.lineTo(x + w / 2, 186 - dip);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 4;
  sharkTex = tex;
  return tex;
}

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------
type Disposables = Array<{dispose: () => void}>;

/** Extrudes a side profile (x = forward, y = up) into a sculpted hull facing -Z. */
function profileHull(
  points: [number, number][],
  width: number,
  bevel: number,
  mat: THREE.Material,
  disposables: Disposables,
): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) shape.lineTo(points[i][0], points[i][1]);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel * 0.8,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(Math.PI / 2); // shape +X (nose) -> world -Z
  disposables.push(geo);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function panel(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  disposables: Disposables,
  rotX = 0,
  rotY = 0,
  rotZ = 0,
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  disposables.push(geo);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rotX, rotY, rotZ);
  m.castShadow = true;
  parent.add(m);
  return m;
}

function cyl(
  parent: THREE.Object3D,
  rTop: number,
  rBot: number,
  h: number,
  seg: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  disposables: Disposables,
  rotX = 0,
  rotZ = 0,
): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(rTop, rBot, h, seg);
  disposables.push(geo);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rotX, 0, rotZ);
  m.castShadow = true;
  parent.add(m);
  return m;
}

/** Wheel group spinning around X. Bottom at y=0 when group placed at y=radius. */
function makeWheel(radius: number, width: number, disposables: Disposables): THREE.Group {
  const g = new THREE.Group();
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 14);
  tireGeo.rotateZ(Math.PI / 2);
  disposables.push(tireGeo);
  const tire = new THREE.Mesh(tireGeo, MAT.tire);
  tire.castShadow = true;
  g.add(tire);
  const rimGeo = new THREE.CylinderGeometry(radius * 0.52, radius * 0.52, width + 0.04, 10);
  rimGeo.rotateZ(Math.PI / 2);
  disposables.push(rimGeo);
  g.add(new THREE.Mesh(rimGeo, MAT.rim));
  const hubGeo = new THREE.CylinderGeometry(radius * 0.2, radius * 0.2, width + 0.1, 8);
  hubGeo.rotateZ(Math.PI / 2);
  disposables.push(hubGeo);
  g.add(new THREE.Mesh(hubGeo, MAT.trimDark));
  return g;
}

function addWheels(
  parent: THREE.Object3D,
  wheels: THREE.Group[],
  positions: [number, number][],
  radius: number,
  width: number,
  disposables: Disposables,
): void {
  positions.forEach(([wx, wz]) => {
    const w = makeWheel(radius, width, disposables);
    w.position.set(wx, radius, wz);
    parent.add(w);
    wheels.push(w);
  });
}

/** Hydraulic ground-spike leg: colored sleeve + steel rod + cone tip. */
function spikeLeg(
  parent: THREE.Object3D,
  x: number,
  z: number,
  height: number,
  sleeveMat: THREE.Material,
  disposables: Disposables,
  tiltZ = 0,
): void {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.z = tiltZ;
  // bracket arm toward hull
  panel(g, 0.55, 0.2, 0.3, MAT.trimDark, x > 0 ? -0.22 : 0.22, height * 0.42, 0, disposables);
  cyl(g, 0.13, 0.15, height * 0.55, 8, sleeveMat, 0, height * 0.72, 0, disposables);
  cyl(g, 0.06, 0.06, height * 0.5, 6, MAT.steel, 0, height * 0.28, 0, disposables);
  const tipGeo = new THREE.ConeGeometry(0.11, 0.42, 6);
  disposables.push(tipGeo);
  const tip = new THREE.Mesh(tipGeo, MAT.trimDark);
  tip.rotation.x = Math.PI;
  tip.position.y = 0.21;
  g.add(tip);
  parent.add(g);
}

/** Propeller anemometer: mast + 3-blade rotor (spins on Z) + tail vane. */
function propellerMast(
  parent: THREE.Object3D,
  spinners: THREE.Group[],
  x: number,
  baseY: number,
  z: number,
  mastH: number,
  rotorR: number,
  mastMat: THREE.Material,
  disposables: Disposables,
): void {
  cyl(parent, 0.07, 0.1, mastH, 6, mastMat, x, baseY + mastH / 2, z, disposables);
  const rotor = new THREE.Group();
  rotor.position.set(x, baseY + mastH + rotorR * 0.55, z);
  rotor.userData.spinAxis = 'z';
  rotor.userData.spinSpeed = 16;
  const hubGeo = new THREE.SphereGeometry(0.14, 8, 6);
  disposables.push(hubGeo);
  rotor.add(new THREE.Mesh(hubGeo, MAT.trimDark));
  for (let b = 0; b < 3; b++) {
    const bladeGeo = new THREE.BoxGeometry(0.16, rotorR, 0.05);
    bladeGeo.translate(0, rotorR / 2 + 0.08, 0);
    disposables.push(bladeGeo);
    const blade = new THREE.Mesh(bladeGeo, MAT.trimDark);
    blade.rotation.z = (b * Math.PI * 2) / 3;
    blade.rotation.y = 0.5; // pitch
    rotor.add(blade);
  }
  parent.add(rotor);
  spinners.push(rotor);
  // tail vane behind rotor
  panel(parent, 0.06, 0.5, 0.55, MAT.trimDark, x, baseY + mastH + rotorR * 0.55, z + 0.45, disposables);
  cyl(parent, 0.05, 0.05, 0.5, 6, mastMat, x, baseY + mastH + rotorR * 0.55, z + 0.2, disposables, Math.PI / 2);
}

/** Headlight pair + translucent beams. Returns beam materials. */
function headlights(
  parent: THREE.Object3D,
  beamMats: THREE.MeshBasicMaterial[],
  y: number,
  z: number,
  spread: number,
  disposables: Disposables,
  tiltX = 0,
): void {
  [-spread, spread].forEach((sx) => {
    panel(parent, 0.5, 0.2, 0.12, MAT.headlight, sx, y, z, disposables, tiltX);
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#fef3c7',
      transparent: true,
      opacity: 0.05,
      depthWrite: false,
      side: THREE.FrontSide,
      blending: THREE.AdditiveBlending,
    });
    beamMats.push(beamMat);
    const beamGeo = new THREE.ConeGeometry(0.8, 4.2, 12, 1, true);
    beamGeo.rotateX(-Math.PI / 2 - 0.16); // point forward (-Z), slight down
    beamGeo.translate(0, 0, -2.1);
    disposables.push(beamGeo);
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(sx, y, z - 0.1);
    beam.renderOrder = 9;
    parent.add(beam);
    // small lamp glow sprite so the headlight reads as "on" from the game camera
    const glowMat = new THREE.SpriteMaterial({
      map: getLampGlowTexture(),
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    disposables.push(glowMat);
    const glow = new THREE.Sprite(glowMat);
    glow.position.set(sx, y, z - 0.25);
    glow.scale.setScalar(1.15);
    glow.renderOrder = 10;
    parent.add(glow);
  });
}

function beacon(
  parent: THREE.Object3D,
  beaconMats: THREE.MeshBasicMaterial[],
  x: number,
  y: number,
  z: number,
  disposables: Disposables,
  color = '#ef4444',
): void {
  const mat = new THREE.MeshBasicMaterial({color});
  beaconMats.push(mat);
  const geo = new THREE.SphereGeometry(0.16, 8, 6);
  disposables.push(geo);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  cyl(parent, 0.09, 0.12, 0.14, 6, MAT.trimDark, x, y - 0.16, z, disposables);
}

// ---------------------------------------------------------------------------
// Variant builders
// ---------------------------------------------------------------------------
interface RigParts {
  wheels: THREE.Group[];
  spinners: THREE.Group[];
  beaconMats: THREE.MeshBasicMaterial[];
  beamMats: THREE.MeshBasicMaterial[];
  disposables: Disposables;
}

function newParts(): RigParts {
  return {wheels: [], spinners: [], beaconMats: [], beamMats: [], disposables: []};
}

/** 1 — Black low wedge intercept vehicle, triangular turret, side spike racks. */
function buildWedgeTiv(body: THREE.Group, p: RigParts): void {
  const hull = profileHull(
    [
      [-5.2, 0.32], [5.15, 0.32], [5.4, 0.52], [4.4, 1.05], [2.2, 1.62],
      [0.9, 1.86], [-2.6, 1.9], [-4.4, 1.55], [-5.25, 0.95],
    ],
    4.3,
    0.16,
    MAT.armorBlack,
    p.disposables,
  );
  body.add(hull);
  // ground-hugging skirt
  panel(body, 4.75, 0.42, 9.9, MAT.trimDark, 0, 0.42, 0.1, p.disposables);
  // nose plow lip
  panel(body, 4.5, 0.3, 0.9, MAT.armorBlackSoft, 0, 0.55, -5.15, p.disposables, 0.3);
  // hood louvers
  for (let i = 0; i < 5; i++) {
    panel(body, 3.1, 0.07, 0.16, MAT.trimDark, 0, 1.28 + i * 0.13, -3.7 + i * 0.34, p.disposables, -0.42);
  }
  // triangular turret prism
  const turret = profileHull(
    [[-1.7, 0], [1.55, 0], [0.25, 1.55]],
    2.5,
    0.1,
    MAT.armorBlackSoft,
    p.disposables,
  );
  turret.position.set(0, 1.82, -0.55);
  body.add(turret);
  // white turret window panels (front slope + sides)
  panel(body, 2.2, 1.15, 0.1, MAT.windowWhite, 0, 2.62, -1.62, p.disposables, -0.72);
  [-1.32, 1.32].forEach((sx) => {
    panel(body, 0.1, 0.85, 1.5, MAT.windowWhite, sx, 2.5, -0.75, p.disposables, 0, 0, sx > 0 ? -0.18 : 0.18);
  });
  beacon(body, p.beaconMats, 0, 3.55, -0.3, p.disposables);
  // side spike racks: angled spike bars along both lower sides
  [-2.42, 2.42].forEach((sx) => {
    for (let i = 0; i < 5; i++) {
      const sz = -3.4 + i * 1.7;
      cyl(body, 0.07, 0.09, 1.15, 6, MAT.steel, sx, 0.55, sz, p.disposables, 0, sx > 0 ? 0.55 : -0.55);
      const tipGeo = new THREE.ConeGeometry(0.09, 0.3, 5);
      p.disposables.push(tipGeo);
      const tip = new THREE.Mesh(tipGeo, MAT.trimDark);
      tip.position.set(sx + (sx > 0 ? 0.3 : -0.3), 0.12, sz);
      tip.rotation.x = Math.PI;
      body.add(tip);
    }
    // side armor plate strips
    panel(body, 0.12, 0.5, 7.6, MAT.armorBlackSoft, sx * 0.94, 1.15, 0.2, p.disposables);
  });
  // rear deck vents
  for (let i = 0; i < 4; i++) {
    panel(body, 3.4, 0.08, 0.22, MAT.trimDark, 0, 1.78 - i * 0.05, 3.3 + i * 0.42, p.disposables, 0.35);
  }
  addWheels(body, p.wheels, [[-2.05, -3.3], [2.05, -3.3], [-2.05, 3.2], [2.05, 3.2]], 0.55, 0.42, p.disposables);
  headlights(body, p.beamMats, 0.85, -5.3, 1.5, p.disposables, 0.25);
}

/** 2 — Black armored truck, propeller mast, red spikes, striped skirt. */
function buildPropellerTruck(body: THREE.Group, p: RigParts): void {
  const hull = profileHull(
    [
      [-4.8, 0.5], [4.25, 0.5], [4.7, 0.78], [3.45, 1.58], [1.9, 1.95],
      [0.95, 2.88], [-3.2, 2.9], [-4.75, 2.05], [-4.95, 1.15],
    ],
    3.85,
    0.2,
    MAT.armorBlack,
    p.disposables,
  );
  body.add(hull);
  // red-white striped lower skirt
  const stripeMat = new THREE.MeshStandardMaterial({map: getStripeTexture(), roughness: 0.55, metalness: 0.2});
  p.disposables.push(stripeMat);
  panel(body, 4.18, 0.52, 8.9, stripeMat, 0, 0.62, 0.05, p.disposables);
  // windshield + side windows (light panels)
  panel(body, 3.0, 1.05, 0.12, MAT.glassLight, 0, 2.42, -1.42, p.disposables, -0.68);
  [-2.0, 2.0].forEach((sx) => {
    panel(body, 0.12, 0.66, 1.7, MAT.glassLight, sx, 2.32, -0.55, p.disposables);
    panel(body, 0.12, 0.6, 1.5, MAT.glassLight, sx, 2.3, 1.6, p.disposables);
    // side armor plate
    panel(body, 0.1, 0.85, 6.4, MAT.armorBlackSoft, sx * 1.0, 1.35, 0.5, p.disposables);
  });
  // front grille (light slatted panel) + yellow plate
  panel(body, 1.7, 0.95, 0.14, MAT.trimLight, 0, 1.12, -4.52, p.disposables, -0.3);
  for (let i = 0; i < 5; i++) {
    panel(body, 1.5, 0.09, 0.06, MAT.trimDark, 0, 0.82 + i * 0.17, -4.6 - i * 0.012, p.disposables, -0.3);
  }
  panel(body, 0.55, 0.3, 0.08, MAT.yellowPlate, -1.35, 0.72, -4.62, p.disposables, -0.2);
  // roof turret + hatch
  panel(body, 1.7, 0.5, 1.9, MAT.armorBlackSoft, 0, 3.12, -0.4, p.disposables);
  panel(body, 1.1, 0.34, 0.1, MAT.glassDark, 0, 3.14, -1.38, p.disposables, -0.25);
  beacon(body, p.beaconMats, 0, 3.55, -0.4, p.disposables);
  // propeller mast at rear roof
  propellerMast(body, p.spinners, 0, 2.9, 3.3, 2.9, 1.05, MAT.steel, p.disposables);
  // red hydraulic corner spikes
  spikeLeg(body, -2.2, -3.7, 2.3, MAT.red, p.disposables);
  spikeLeg(body, 2.2, -3.7, 2.3, MAT.red, p.disposables);
  spikeLeg(body, -2.2, 3.5, 2.3, MAT.red, p.disposables);
  spikeLeg(body, 2.2, 3.5, 2.3, MAT.red, p.disposables);
  addWheels(body, p.wheels, [[-1.95, -2.95], [1.95, -2.95], [-1.95, 2.85], [1.95, 2.85]], 0.62, 0.46, p.disposables);
  headlights(body, p.beamMats, 1.05, -4.66, 1.55, p.disposables, 0.15);
}

/** 3 — White-grey wedge, roof cupola dome, forked rear weather mast, red clamps. */
function buildWhiteWedge(body: THREE.Group, p: RigParts): void {
  const hull = profileHull(
    [
      [-4.35, 0.55], [3.95, 0.5], [4.5, 0.68], [3.65, 1.52], [1.8, 1.86],
      [0.5, 2.74], [-2.3, 2.72], [-3.95, 1.98], [-4.5, 1.1],
    ],
    3.1,
    0.3,
    MAT.armorWhite,
    p.disposables,
  );
  body.add(hull);
  panel(body, 3.72, 0.62, 7.7, MAT.trimDark, 0, 0.8, 0.2, p.disposables); // dark skirt band
  panel(body, 3.55, 0.42, 1.1, MAT.armorWhiteMid, 0, 0.66, -4.1, p.disposables, 0.32); // nose plow
  // grille louvers
  panel(body, 2.5, 0.75, 0.16, MAT.trimDark, 0, 1.16, -4.2, p.disposables, -0.35);
  for (let i = -5; i <= 5; i++) {
    panel(body, 0.08, 0.8, 0.2, MAT.armorGreyDark, i * 0.22, 1.16, -4.22, p.disposables, -0.35);
  }
  for (let i = 0; i < 6; i++) {
    panel(body, 2.7, 0.08, 0.16, MAT.trimDark, 0, 1.6 + i * 0.04, -3.25 + i * 0.26, p.disposables, -0.18);
  }
  // windshield split panes
  panel(body, 2.85, 1.2, 0.14, MAT.glassDark, 0, 2.32, -1.18, p.disposables, -0.92);
  panel(body, 0.15, 1.28, 0.18, MAT.trimDark, 0, 2.33, -1.2, p.disposables, -0.92);
  [-1.84, 1.84].forEach((sx) => {
    panel(body, 0.12, 0.6, 2.1, MAT.glassDark, sx, 2.16, -0.05, p.disposables);
    panel(body, 0.12, 0.54, 1.6, MAT.glassDark, sx, 2.14, 2.35, p.disposables);
    for (let k = 0; k < 4; k++) {
      panel(body, 0.1, 0.4, 0.13, k >= 2 ? MAT.red : MAT.trimDark, sx, 1.14, -2.0 + k * 0.28, p.disposables);
    }
  });
  // roof cupola dome (slow spinner)
  const dome = new THREE.Group();
  dome.position.set(0, 2.86, 0.38);
  dome.userData.spinAxis = 'y';
  dome.userData.spinSpeed = 1.1;
  cyl(dome, 1.5, 1.64, 0.42, 16, MAT.armorWhiteMid, 0, 0, 0, p.disposables);
  cyl(dome, 1.12, 1.26, 0.56, 10, MAT.armorWhite, 0, 0.44, 0, p.disposables);
  cyl(dome, 1.02, 1.16, 0.4, 10, MAT.glassDark, 0, 0.5, 0, p.disposables);
  cyl(dome, 0.72, 1.04, 0.24, 10, MAT.armorWhite, 0, 0.82, 0, p.disposables);
  body.add(dome);
  p.spinners.push(dome);
  beacon(body, p.beaconMats, 0, 3.95, 0.38, p.disposables);
  // forked rear weather mast: pole + cross arm + sensor pod + anemometer rotor
  const mastMat = MAT.armorWhite;
  const coneGeo = new THREE.ConeGeometry(0.55, 0.72, 6);
  p.disposables.push(coneGeo);
  const mastBase = new THREE.Mesh(coneGeo, mastMat);
  mastBase.position.set(0, 2.95, 2.95);
  body.add(mastBase);
  cyl(body, 0.11, 0.14, 2.45, 8, mastMat, 0, 4.25, 2.95, p.disposables);
  panel(body, 2.45, 0.14, 0.14, mastMat, 0, 5.18, 2.95, p.disposables);
  [-0.52, 0.52].forEach((sx) => {
    panel(body, 0.09, 0.95, 0.09, mastMat, sx, 4.78, 2.95, p.disposables, 0, 0, sx > 0 ? -0.78 : 0.78);
  });
  cyl(body, 0.24, 0.24, 0.56, 8, MAT.trimDark, -1.18, 5.54, 2.95, p.disposables);
  const rotor = new THREE.Group();
  rotor.position.set(1.18, 5.62, 2.95);
  rotor.userData.spinAxis = 'z';
  rotor.userData.spinSpeed = 15;
  panel(rotor, 0.2, 0.2, 0.6, MAT.trimDark, 0, 0, 0, p.disposables);
  for (let b = 0; b < 4; b++) {
    const bladeGeo = new THREE.BoxGeometry(0.13, 0.62, 0.07);
    bladeGeo.translate(0, 0.36, -0.3);
    p.disposables.push(bladeGeo);
    const blade = new THREE.Mesh(bladeGeo, MAT.trimDark);
    blade.rotation.z = (b * Math.PI) / 2;
    rotor.add(blade);
  }
  panel(rotor, 0.07, 0.44, 0.44, MAT.trimDark, 0, 0.1, 0.42, p.disposables);
  body.add(rotor);
  p.spinners.push(rotor);
  // red clamp spike posts at 4 corners
  [[-2.1, -3.55], [2.1, -3.55], [-2.1, 2.95], [2.1, 2.95]].forEach(([sx, sz]) => {
    panel(body, 0.42, 0.22, 0.34, MAT.armorWhiteMid, sx + (sx > 0 ? -0.18 : 0.18), 0.72, sz, p.disposables);
    panel(body, 0.17, 2.3, 0.21, MAT.armorWhite, sx, 1.36, sz, p.disposables);
    const tipGeo = new THREE.ConeGeometry(0.11, 0.34, 4);
    p.disposables.push(tipGeo);
    const tip = new THREE.Mesh(tipGeo, MAT.trimDark);
    tip.rotation.x = Math.PI;
    tip.position.set(sx, 0.19, sz);
    body.add(tip);
    panel(body, 0.46, 0.54, 0.36, MAT.red, sx, 2.66, sz, p.disposables);
  });
  addWheels(body, p.wheels, [[-1.8, -2.45], [1.8, -2.45], [-1.8, 2.35], [1.8, 2.35]], 0.62, 0.46, p.disposables);
  // fenders
  const fenderGeo = new THREE.CylinderGeometry(0.8, 0.8, 0.58, 10, 1, false, 0, Math.PI);
  fenderGeo.rotateZ(Math.PI / 2);
  fenderGeo.rotateX(Math.PI / 2);
  p.disposables.push(fenderGeo);
  [[-1.8, -2.45], [1.8, -2.45], [-1.8, 2.35], [1.8, 2.35]].forEach(([wx, wz]) => {
    const f = new THREE.Mesh(fenderGeo, MAT.armorWhiteMid);
    f.position.set(wx, 0.7, wz);
    body.add(f);
  });
  headlights(body, p.beamMats, 1.14, -4.2, 1.35, p.disposables, 0.1);
  [-1.35, 1.35].forEach((sx) => panel(body, 0.5, 0.13, 0.1, MAT.amber, sx, 0.96, -4.22, p.disposables));
}

/** 4 — Grey armored SUV interceptor, sloped grille front, red spike posts. */
function buildGreySuv(body: THREE.Group, p: RigParts): void {
  const hull = profileHull(
    [
      [-4.6, 0.55], [4.15, 0.55], [4.55, 0.92], [3.25, 1.78], [1.72, 2.02],
      [1.02, 3.02], [-3.35, 3.04], [-4.55, 2.25], [-4.75, 1.2],
    ],
    3.75,
    0.2,
    MAT.armorGrey,
    p.disposables,
  );
  body.add(hull);
  // sloped front armor + grille slats
  panel(body, 3.3, 1.15, 0.16, MAT.armorGreyDark, 0, 1.28, -4.32, p.disposables, -0.38);
  for (let i = 0; i < 4; i++) {
    panel(body, 1.7, 0.11, 0.08, MAT.trimDark, 0, 1.02 + i * 0.2, -4.48 - i * 0.03, p.disposables, -0.38);
  }
  panel(body, 1.3, 0.34, 0.22, MAT.trimDark, 0, 0.98, -4.58, p.disposables, -0.3); // winch block
  // hood ribs
  for (let i = 0; i < 5; i++) {
    panel(body, 3.0, 0.06, 0.14, MAT.armorGreyDark, 0, 1.86 + i * 0.035, -3.15 + i * 0.3, p.disposables, -0.22);
  }
  // dark window band
  panel(body, 3.15, 0.95, 0.12, MAT.glassDark, 0, 2.5, -1.5, p.disposables, -0.62);
  [-1.95, 1.95].forEach((sx) => {
    panel(body, 0.12, 0.78, 1.65, MAT.glassDark, sx, 2.48, -0.7, p.disposables);
    panel(body, 0.12, 0.78, 1.5, MAT.glassDark, sx, 2.48, 1.15, p.disposables);
    // lower side skirt panel + door outline trim
    panel(body, 0.1, 0.95, 5.6, MAT.armorGreyDark, sx, 1.05, 0.35, p.disposables);
    panel(body, 0.08, 0.16, 0.5, MAT.trimDark, sx * 1.02, 1.95, -0.55, p.disposables); // mirror stub base
    panel(body, 0.3, 0.34, 0.12, MAT.trimDark, sx * 1.06, 2.25, -1.35, p.disposables); // mirror
  });
  // roof sensor bar + small dome + antenna
  panel(body, 2.2, 0.18, 0.5, MAT.trimDark, 0, 3.2, -0.9, p.disposables);
  const domeGeo = new THREE.SphereGeometry(0.42, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  p.disposables.push(domeGeo);
  const dome = new THREE.Mesh(domeGeo, MAT.trimLight);
  dome.position.set(0, 3.18, 0.5);
  body.add(dome);
  cyl(body, 0.035, 0.05, 1.7, 5, MAT.trimDark, -1.3, 3.95, 2.6, p.disposables);
  beacon(body, p.beaconMats, 1.2, 3.32, -0.9, p.disposables, '#f59e0b');
  // red front spike posts + side spikes
  [-2.05, 2.05].forEach((sx) => {
    cyl(body, 0.13, 0.15, 2.5, 8, MAT.red, sx, 1.55, -3.5, p.disposables);
    cyl(body, 0.05, 0.05, 0.5, 6, MAT.steel, sx, 0.35, -3.5, p.disposables);
  });
  spikeLeg(body, -2.1, 2.9, 1.9, MAT.red, p.disposables);
  spikeLeg(body, 2.1, 2.9, 1.9, MAT.red, p.disposables);
  addWheels(body, p.wheels, [[-1.92, -2.7], [1.92, -2.7], [-1.92, 2.6], [1.92, 2.6]], 0.68, 0.48, p.disposables);
  // fender flares
  const fenderGeo = new THREE.CylinderGeometry(0.86, 0.86, 0.56, 10, 1, false, 0, Math.PI);
  fenderGeo.rotateZ(Math.PI / 2);
  fenderGeo.rotateX(Math.PI / 2);
  p.disposables.push(fenderGeo);
  [[-1.92, -2.7], [1.92, -2.7], [-1.92, 2.6], [1.92, 2.6]].forEach(([wx, wz]) => {
    const f = new THREE.Mesh(fenderGeo, MAT.armorGreyDark);
    f.position.set(wx, 0.76, wz);
    body.add(f);
  });
  headlights(body, p.beamMats, 1.32, -4.52, 1.45, p.disposables, 0.12);
}

/** 5 — Black six-wheel shark-mouth vehicle, purple spikes, propeller mast. */
function buildSharkSix(body: THREE.Group, p: RigParts): void {
  const hull = profileHull(
    [
      [-5.8, 0.5], [5.15, 0.5], [5.85, 1.02], [4.25, 1.92], [2.25, 2.22],
      [1.25, 3.12], [-3.8, 3.14], [-5.75, 2.42], [-5.95, 1.2],
    ],
    3.95,
    0.18,
    MAT.armorBlack,
    p.disposables,
  );
  body.add(hull);
  // shark-teeth mouth decal on sloped nose
  const teethMat = new THREE.MeshBasicMaterial({
    map: getSharkTeethTexture(),
    transparent: true,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  p.disposables.push(teethMat);
  const teethGeo = new THREE.PlaneGeometry(3.5, 1.7);
  p.disposables.push(teethGeo);
  const teeth = new THREE.Mesh(teethGeo, teethMat);
  // Lie on the nose slope (surface from z-5.95,y1.2 to z-3.8,y3.14), offset out
  teeth.position.set(0, 1.95, -5.32);
  teeth.rotation.x = 0.73;
  teeth.renderOrder = 3;
  body.add(teeth);
  // nose armor cheeks
  [-1.95, 1.95].forEach((sx) => {
    panel(body, 0.35, 1.5, 2.2, MAT.armorBlackSoft, sx, 1.15, -4.6, p.disposables, -0.3, sx > 0 ? -0.22 : 0.22);
  });
  // cabin glass + roof hatch
  panel(body, 3.1, 0.9, 0.12, MAT.glassLight, 0, 2.68, -1.62, p.disposables, -0.6);
  [-2.02, 2.02].forEach((sx) => {
    panel(body, 0.12, 0.62, 1.5, MAT.glassLight, sx, 2.62, -0.7, p.disposables);
    // segmented side armor panels
    for (let i = 0; i < 3; i++) {
      panel(body, 0.1, 1.05, 2.5, MAT.armorBlackSoft, sx, 1.35, -2.2 + i * 2.75, p.disposables);
    }
  });
  panel(body, 1.6, 0.16, 1.7, MAT.armorBlackSoft, -0.6, 3.42, -0.5, p.disposables, 0, 0, 0.35); // angled hatch
  cyl(body, 0.55, 0.7, 0.4, 10, MAT.trimDark, 0.8, 3.3, 0.6, p.disposables); // radar base
  // orange roof marker lights
  for (let i = 0; i < 5; i++) {
    panel(body, 0.24, 0.16, 0.12, MAT.orangeLamp, -0.9 + i * 0.45, 3.28, -1.55, p.disposables);
  }
  beacon(body, p.beaconMats, -1.5, 3.42, 0.9, p.disposables, '#fb923c');
  // tall rear propeller mast
  propellerMast(body, p.spinners, 0, 3.1, 4.4, 3.4, 1.15, MAT.steel, p.disposables);
  // purple hydraulic spikes (3 per side)
  [-2.25, 2.25].forEach((sx) => {
    spikeLeg(body, sx, -2.7, 2.4, MAT.purple, p.disposables);
    spikeLeg(body, sx, 0.7, 2.4, MAT.purple, p.disposables);
    spikeLeg(body, sx, 3.9, 2.4, MAT.purple, p.disposables);
  });
  // six wheels, three axles
  addWheels(
    body,
    p.wheels,
    [[-2.0, -3.5], [2.0, -3.5], [-2.0, -0.3], [2.0, -0.3], [-2.0, 2.9], [2.0, 2.9]],
    0.58,
    0.44,
    p.disposables,
  );
  headlights(body, p.beamMats, 1.85, -5.35, 1.4, p.disposables, 0.2);
}

const BUILDERS = [buildWedgeTiv, buildPropellerTruck, buildWhiteWedge, buildGreySuv, buildSharkSix];
// Sized up so the vehicle reads clearly at gameplay camera distance.
const VARIANT_SCALES = [1.55, 1.62, 1.7, 1.64, 1.5];

/** Builds one storm-chaser vehicle variant (0..4). Faces -Z, bottom at Y=0. */
export function createStormChaserVehicle(variant: number): StormChaserRig {
  const idx = ((variant % STORM_CHASER_VARIANT_COUNT) + STORM_CHASER_VARIANT_COUNT) % STORM_CHASER_VARIANT_COUNT;
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  const parts = newParts();
  BUILDERS[idx](bodyGroup, parts);
  root.scale.setScalar(VARIANT_SCALES[idx]);
  return {
    root,
    bodyGroup,
    variant: idx,
    wheels: parts.wheels,
    spinners: parts.spinners,
    beaconMats: parts.beaconMats,
    beamMats: parts.beamMats,
    dispose: () => {
      parts.disposables.forEach((d) => d.dispose());
    },
  };
}

/** Animates wheels, propellers/radars, beacons, beams and a subtle body bob. */
export function updateStormChaserRig(
  rig: StormChaserRig,
  dt: number,
  t: number,
  speed: number,
): void {
  const wheelSpin = (speed * dt) / 0.6;
  rig.wheels.forEach((w) => {
    w.rotation.x -= wheelSpin;
  });
  rig.spinners.forEach((s) => {
    const axis = (s.userData.spinAxis as string) || 'y';
    const spd = (s.userData.spinSpeed as number) || 8;
    if (axis === 'z') s.rotation.z += dt * spd;
    else if (axis === 'x') s.rotation.x += dt * spd;
    else s.rotation.y += dt * spd;
  });
  const blink = Math.sin(t * 13) > 0;
  rig.beaconMats.forEach((m, i) => {
    m.color.set(blink !== (i % 2 === 0) ? '#ef4444' : '#fde047');
  });
  rig.beamMats.forEach((m) => {
    m.opacity = 0.09 + Math.sin(t * 7.3) * 0.015;
  });
  // subtle suspension bob + pitch while driving
  rig.bodyGroup.position.y = Math.sin(t * 9.5) * 0.045 * Math.min(1, speed / 18);
  rig.bodyGroup.rotation.x = Math.sin(t * 6.2) * 0.006 * Math.min(1, speed / 18);
}
