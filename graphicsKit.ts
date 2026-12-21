// tslint:disable
/* eslint-disable */
// ============================================================================
// GRAPHICS KIT — beveled / tapered / roof geometry + sharp canvas textures
// Shared by cityBuilder to kill the "plain box" look. Geometries are cached
// by rounded dimensions and reused across props/maps (bounded count).
// All "bottom-origin" geometries sit with their base at y = 0, centered XZ.
// ============================================================================
import * as THREE from 'three';

const geoCache = new Map<string, THREE.BufferGeometry>();
const key2 = (n: number) => Math.round(n * 50) / 50;

function cached(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  const hit = geoCache.get(key);
  if (hit) return hit;
  const g = make();
  geoCache.set(key, g);
  return g;
}

/** Merge coincident vertices (by position) so computeVertexNormals gives smooth shading. */
function mergeByPosition(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const pos = src.getAttribute('position');
  const index = src.getIndex();
  const map = new Map<string, number>();
  const verts: number[] = [];
  const remap = new Uint32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const k = `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`;
    let idx = map.get(k);
    if (idx === undefined) {
      idx = verts.length / 3;
      map.set(k, idx);
      verts.push(x, y, z);
    }
    remap[i] = idx;
  }
  const idxArr: number[] = [];
  if (index) {
    for (let i = 0; i < index.count; i++) idxArr.push(remap[index.getX(i)]);
  } else {
    for (let i = 0; i < pos.count; i++) idxArr.push(remap[i]);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  out.setIndex(idxArr);
  // simple box-projected UVs (good enough for solid / lightly textured use)
  const uv = new Float32Array((verts.length / 3) * 2);
  out.computeBoundingBox();
  const bb = out.boundingBox!;
  const sx = Math.max(0.001, bb.max.x - bb.min.x);
  const sy = Math.max(0.001, bb.max.y - bb.min.y);
  const sz = Math.max(0.001, bb.max.z - bb.min.z);
  out.computeVertexNormals();
  const nrm = out.getAttribute('normal');
  for (let i = 0; i < verts.length / 3; i++) {
    const ax = Math.abs(nrm.getX(i)), ay = Math.abs(nrm.getY(i)), az = Math.abs(nrm.getZ(i));
    if (ay >= ax && ay >= az) {
      uv[i * 2] = (verts[i * 3] - bb.min.x) / sx;
      uv[i * 2 + 1] = (verts[i * 3 + 2] - bb.min.z) / sz;
    } else if (ax >= az) {
      uv[i * 2] = (verts[i * 3 + 2] - bb.min.z) / sz;
      uv[i * 2 + 1] = (verts[i * 3 + 1] - bb.min.y) / sy;
    } else {
      uv[i * 2] = (verts[i * 3] - bb.min.x) / sx;
      uv[i * 2 + 1] = (verts[i * 3 + 1] - bb.min.y) / sy;
    }
  }
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}

/**
 * Rounded box via BoxGeometry vertex displacement toward a rounded-rect core.
 * Smooth normals; bevel radius r. Centered at origin.
 */
export function roundedBoxCentered(w: number, h: number, d: number, r: number, seg = 3): THREE.BufferGeometry {
  const rr = Math.min(r, Math.min(w, h, d) / 2 - 0.001);
  return cached(`rb|${key2(w)}|${key2(h)}|${key2(d)}|${key2(rr)}|${seg}`, () => {
    const s = Math.max(2, seg * 2);
    const box = new THREE.BoxGeometry(w, h, d, s, s, s);
    const pos = box.getAttribute('position');
    const ix = w / 2 - rr, iy = h / 2 - rr, iz = d / 2 - rr;
    const v = new THREE.Vector3();
    const c = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      c.set(
        THREE.MathUtils.clamp(v.x, -ix, ix),
        THREE.MathUtils.clamp(v.y, -iy, iy),
        THREE.MathUtils.clamp(v.z, -iz, iz),
      );
      const delta = v.clone().sub(c);
      const len = delta.length();
      if (len > 1e-6) {
        const p = c.add(delta.multiplyScalar(rr / len));
        pos.setXYZ(i, p.x, p.y, p.z);
      }
    }
    const merged = mergeByPosition(box);
    box.dispose();
    return merged;
  });
}

/** Rounded box, base at y = 0. */
export function roundedBox(w: number, h: number, d: number, r: number, seg = 3): THREE.BufferGeometry {
  return cached(`rbb|${key2(w)}|${key2(h)}|${key2(d)}|${key2(r)}|${seg}`, () => {
    const g = roundedBoxCentered(w, h, d, r, seg).clone();
    g.translate(0, h / 2, 0);
    return g;
  });
}

/** Chamfered box = rounded box with small radius + fewer segments (crisper facet). */
export function chamferedBox(w: number, h: number, d: number, c = 0.18): THREE.BufferGeometry {
  return roundedBox(w, h, d, c, 1);
}

/** Trapezoid frustum box (bottom wb×db, top wt×dt), base at y = 0, flat faces. */
export function taperedBox(wb: number, db: number, wt: number, dt: number, h: number): THREE.BufferGeometry {
  return cached(`tb|${key2(wb)}|${key2(db)}|${key2(wt)}|${key2(dt)}|${key2(h)}`, () => {
    const b: [number, number][] = [[-wb / 2, -db / 2], [wb / 2, -db / 2], [wb / 2, db / 2], [-wb / 2, db / 2]];
    const t: [number, number][] = [[-wt / 2, -dt / 2], [wt / 2, -dt / 2], [wt / 2, dt / 2], [-wt / 2, dt / 2]];
    const positions: number[] = [];
    const uvs: number[] = [];
    const quad = (a: number[], bb: number[], c: number[], dd: number[]) => {
      positions.push(...a, ...bb, ...c, ...a, ...c, ...dd);
      uvs.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
    };
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      quad([b[i][0], 0, b[i][1]], [b[j][0], 0, b[j][1]], [t[j][0], h, t[j][1]], [t[i][0], h, t[i][1]]);
    }
    quad([t[3][0], h, t[3][1]], [t[2][0], h, t[2][1]], [t[1][0], h, t[1][1]], [t[0][0], h, t[0][1]]);
    quad([b[0][0], 0, b[0][1]], [b[1][0], 0, b[1][1]], [b[2][0], 0, b[2][1]], [b[3][0], 0, b[3][1]]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.computeVertexNormals();
    return g;
  });
}

/**
 * Gable (prism) roof: ridge runs along Z, slopes face ±X, gable triangles at ±Z.
 * Base rectangle w×d at y = 0, ridge height h. Slope UVs suit tile textures.
 */
export function prismRoof(w: number, h: number, d: number): THREE.BufferGeometry {
  return cached(`pr|${key2(w)}|${key2(h)}|${key2(d)}`, () => {
    const hw = w / 2, hd = d / 2;
    const positions: number[] = [];
    const uvs: number[] = [];
    const tri = (a: number[], b: number[], c: number[], ua: number[], ub: number[], uc: number[]) => {
      positions.push(...a, ...b, ...c);
      uvs.push(...ua, ...ub, ...uc);
    };
    const quad = (a: number[], b: number[], c: number[], dd: number[]) => {
      tri(a, b, c, [0, 0], [1, 0], [1, 1]);
      tri(a, c, dd, [0, 0], [1, 1], [0, 1]);
    };
    // slopes
    quad([-hw, 0, -hd], [0, h, -hd], [0, h, hd], [-hw, 0, hd]);
    quad([0, h, -hd], [hw, 0, -hd], [hw, 0, hd], [0, h, hd]);
    // gables
    tri([-hw, 0, -hd], [hw, 0, -hd], [0, h, -hd], [0, 0], [1, 0], [0.5, 1]);
    tri([hw, 0, hd], [-hw, 0, hd], [0, h, hd], [0, 0], [1, 0], [0.5, 1]);
    // underside
    quad([-hw, 0, hd], [hw, 0, hd], [hw, 0, -hd], [-hw, 0, -hd]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.computeVertexNormals();
    return g;
  });
}

/** Hip roof: ridge along X with length ridgeFrac×w, four slopes. Base at y = 0. */
export function hipRoof(w: number, h: number, d: number, ridgeFrac = 0.42): THREE.BufferGeometry {
  return cached(`hr|${key2(w)}|${key2(h)}|${key2(d)}|${key2(ridgeFrac)}`, () => {
    const hw = w / 2, hd = d / 2, rx = (w * ridgeFrac) / 2;
    const positions: number[] = [];
    const uvs: number[] = [];
    const tri = (a: number[], b: number[], c: number[]) => {
      positions.push(...a, ...b, ...c);
      uvs.push(0, 0, 1, 0, 0.5, 1);
    };
    const quad = (a: number[], b: number[], c: number[], dd: number[]) => {
      positions.push(...a, ...b, ...c, ...a, ...c, ...dd);
      uvs.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
    };
    quad([-hw, 0, -hd], [hw, 0, -hd], [rx, h, 0], [-rx, h, 0]); // front slope
    quad([hw, 0, hd], [-hw, 0, hd], [-rx, h, 0], [rx, h, 0]); // back slope
    tri([-hw, 0, hd], [-hw, 0, -hd], [-rx, h, 0]); // left hip
    tri([hw, 0, -hd], [hw, 0, hd], [rx, h, 0]); // right hip
    quad([-hw, 0, hd], [hw, 0, hd], [hw, 0, -hd], [-hw, 0, -hd]); // underside
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.computeVertexNormals();
    return g;
  });
}

/** Gambrel (barn) roof: two-slope profile per side, extruded along Z. Base at y = 0. */
export function gambrelRoof(w: number, h: number, d: number): THREE.BufferGeometry {
  return cached(`gr|${key2(w)}|${key2(h)}|${key2(d)}`, () => {
    const hw = w / 2, hd = d / 2;
    // profile points from left eave to right eave (x, y)
    const prof: [number, number][] = [
      [-hw, 0], [-hw * 0.92, h * 0.55], [-hw * 0.42, h], [hw * 0.42, h], [hw * 0.92, h * 0.55], [hw, 0],
    ];
    const positions: number[] = [];
    const uvs: number[] = [];
    const quad = (a: number[], b: number[], c: number[], dd: number[]) => {
      positions.push(...a, ...b, ...c, ...a, ...c, ...dd);
      uvs.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
    };
    for (let i = 0; i < prof.length - 1; i++) {
      const [x1, y1] = prof[i];
      const [x2, y2] = prof[i + 1];
      quad([x1, y1, -hd], [x2, y2, -hd], [x2, y2, hd], [x1, y1, hd]);
    }
    // end caps (fan)
    const cap = (z: number, flip: boolean) => {
      for (let i = 1; i < prof.length - 1; i++) {
        const a = [prof[0][0], prof[0][1], z];
        const b = [prof[i][0], prof[i][1], z];
        const c = [prof[i + 1][0], prof[i + 1][1], z];
        if (flip) positions.push(...a, ...c, ...b);
        else positions.push(...a, ...b, ...c);
        uvs.push(0, 0, 0.5, 0.5, 1, 0);
      }
    };
    cap(-hd, true);
    cap(hd, false);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.computeVertexNormals();
    return g;
  });
}

/** Tapered cylinder (lighthouse / silo / trunk), base at y = 0. */
export function taperedCylinder(rBottom: number, rTop: number, h: number, seg = 14): THREE.BufferGeometry {
  return cached(`tc|${key2(rBottom)}|${key2(rTop)}|${key2(h)}|${seg}`, () => {
    const g = new THREE.CylinderGeometry(rTop, rBottom, h, seg);
    g.translate(0, h / 2, 0);
    return g;
  });
}

/** Curved shop awning: width w along X, projects `proj` toward -Z, drops `drop`. Origin at wall edge, y = 0 at top. */
export function awningGeo(w: number, proj: number, drop: number): THREE.BufferGeometry {
  return cached(`aw|${key2(w)}|${key2(proj)}|${key2(drop)}`, () => {
    const radius = (proj * proj + drop * drop) / (2 * Math.max(0.01, drop));
    const theta = Math.asin(Math.min(1, proj / radius));
    const g = new THREE.CylinderGeometry(radius, radius, w, 14, 1, true, Math.PI / 2 - theta, theta * 1.15);
    g.rotateZ(Math.PI / 2); // axis -> X
    g.rotateY(Math.PI); // face -Z
    g.computeBoundingBox();
    const bb = g.boundingBox!;
    g.translate(0, -bb.max.y, -bb.max.z + 0.05);
    return g;
  });
}

/** Wooden barrel with bulged staves (LatheGeometry), base at y = 0. UV: u around, v up. */
export function barrelGeo(r: number, h: number): THREE.BufferGeometry {
  return cached(`ba|${key2(r)}|${key2(h)}`, () => {
    const pts: THREE.Vector2[] = [];
    const profile: [number, number][] = [
      [0.001, 0], [r * 0.86, 0], [r * 0.97, h * 0.18], [r * 1.06, h * 0.5], [r * 0.97, h * 0.82], [r * 0.86, h], [0.001, h],
    ];
    profile.forEach(([x, y]) => pts.push(new THREE.Vector2(x, y)));
    const g = new THREE.LatheGeometry(pts, 14);
    return g;
  });
}

/** Cone with seeded radial noise + irregular rim (volcano / ice spire / rock). Base at y = 0. */
export function irregularCone(r: number, h: number, seed = 7, radialSegs = 22, heightSegs = 6): THREE.BufferGeometry {
  return cached(`ic|${key2(r)}|${key2(h)}|${seed}|${radialSegs}|${heightSegs}`, () => {
    const g = new THREE.ConeGeometry(r, h, radialSegs, heightSegs, false);
    g.translate(0, h / 2, 0);
    let s = seed * 7919 + 13;
    const rnd = () => {
      s = (s * 1103515245 + 12345) % 2147483648;
      return s / 2147483648;
    };
    const pos = g.getAttribute('position');
    const ringNoise: number[] = [];
    for (let i = 0; i < radialSegs; i++) ringNoise.push(0.82 + rnd() * 0.36);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const rad = Math.hypot(x, z);
      if (rad < 0.01) continue;
      const ang = Math.atan2(z, x);
      const idx = ((Math.round(((ang + Math.PI) / (Math.PI * 2)) * radialSegs) % radialSegs) + radialSegs) % radialSegs;
      const hFrac = y / h;
      const wobble = ringNoise[idx] * (1 - hFrac * 0.35) + Math.sin(ang * 3 + seed) * 0.06;
      pos.setX(i, x * wobble);
      pos.setZ(i, z * wobble);
      if (hFrac > 0.86) pos.setY(i, y - (1 - ringNoise[idx]) * h * 0.1);
    }
    const merged = mergeByPosition(g);
    g.dispose();
    return merged;
  });
}

/** Hemisphere dome, base at y = 0. */
export function domeGeo(r: number, widthSegs = 18, heightSegs = 10): THREE.BufferGeometry {
  return cached(`dm|${key2(r)}|${widthSegs}|${heightSegs}`, () => {
    return new THREE.SphereGeometry(r, widthSegs, heightSegs, 0, Math.PI * 2, 0, Math.PI / 2);
  });
}

/** Palm frond: flattened cone tapering to a tip, extending +X from origin. */
export function frondGeo(len: number, width: number): THREE.BufferGeometry {
  return cached(`fr|${key2(len)}|${key2(width)}`, () => {
    const g = new THREE.ConeGeometry(width / 2, len, 6);
    g.rotateZ(-Math.PI / 2); // tip toward +X
    g.translate(len / 2, 0, 0);
    g.scale(1, 0.28, 1);
    return g;
  });
}

/** Ring / collar torus lying flat, centered at origin. */
export function collarGeo(r: number, tube: number): THREE.BufferGeometry {
  return cached(`co|${key2(r)}|${key2(tube)}`, () => {
    const g = new THREE.TorusGeometry(r, tube, 8, 22);
    g.rotateX(Math.PI / 2);
    return g;
  });
}

// ============================================================================
// TEXTURES — sharp canvas detail, anisotropy 16, mipmapped, sRGB
// ============================================================================

function kitTexture(c: HTMLCanvasElement, repeat = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 16;
  tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return [c, c.getContext('2d')!];
}

let texSeed = 987654;
function trnd(): number {
  texSeed = (texSeed * 1103515245 + 12345) % 2147483648;
  return texSeed / 2147483648;
}

/** Building facade: brick courses + framed windows with mullions, sills, lintels. Tiles 4×4. */
export function brickFacadeTexture(wallColor: string, size = 512): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size);
  const S = size / 512;
  ctx.scale(S, S);
  ctx.fillStyle = wallColor;
  ctx.fillRect(0, 0, 512, 512);
  // brick courses
  ctx.strokeStyle = 'rgba(0,0,0,0.10)';
  ctx.lineWidth = 1.6;
  for (let y = 0; y <= 512; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.07)';
  for (let row = 0; row < 32; row++) {
    const off = row % 2 === 0 ? 0 : 24;
    for (let x = off; x < 512; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, row * 16);
      ctx.lineTo(x, row * 16 + 16);
      ctx.stroke();
    }
  }
  // subtle tonal patches
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = trnd() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(trnd() * 480, trnd() * 480, 24 + trnd() * 40, 12 + trnd() * 20);
  }
  // windows 4×4 with frame, mullions, sill, lintel, shine, some lit
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 4; col++) {
      const x = 34 + col * 120;
      const y = 30 + r * 120;
      const w = 58, h = 70;
      const lit = (r * 5 + col * 3 + ((wallColor.charCodeAt(1) || 0) % 3)) % 4 === 0;
      // lintel + sill
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(x - 7, y - 9, w + 14, 7);
      ctx.fillStyle = 'rgba(30,41,59,0.35)';
      ctx.fillRect(x - 7, y - 3, w + 14, 3);
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fillRect(x - 8, y + h + 3, w + 16, 6);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(x - 8, y + h + 9, w + 16, 3);
      // frame
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
      // glass
      const grad = ctx.createLinearGradient(x, y, x + w, y + h);
      if (lit) {
        grad.addColorStop(0, '#fef3c7');
        grad.addColorStop(1, '#fbbf24');
      } else if ((r + col) % 3 === 0) {
        grad.addColorStop(0, '#e0f2fe');
        grad.addColorStop(1, '#7dd3fc');
      } else {
        grad.addColorStop(0, '#bae6fd');
        grad.addColorStop(1, '#0284c7');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w, h);
      // mullions
      ctx.fillStyle = 'rgba(30,41,59,0.85)';
      ctx.fillRect(x + w / 2 - 2, y, 4, h);
      ctx.fillRect(x, y + h / 2 - 2, w, 4);
      ctx.fillRect(x, y + h * 0.24, w, 2.4);
      // diagonal shine
      ctx.fillStyle = 'rgba(255,255,255,0.38)';
      ctx.beginPath();
      ctx.moveTo(x + 6, y + h);
      ctx.lineTo(x + 24, y);
      ctx.lineTo(x + 36, y);
      ctx.lineTo(x + 18, y + h);
      ctx.closePath();
      ctx.fill();
      if (lit) {
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.fillRect(x + 6, y + 8, 14, 20);
      }
    }
  }
  // floor shadow lines
  ctx.fillStyle = 'rgba(0,0,0,0.10)';
  for (let r = 0; r < 4; r++) ctx.fillRect(0, 118 + r * 120, 512, 4);
  return kitTexture(c, true);
}

/** Vertical wood planks with grain + knots. */
export function plankTexture(base: string, dark: string, size = 256): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size);
  const S = size / 256;
  ctx.scale(S, S);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  const plankW = 32;
  for (let p = 0; p < 256 / plankW; p++) {
    ctx.fillStyle = p % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(p * plankW, 0, plankW, 256);
    // grain streaks
    for (let gLine = 0; gLine < 7; gLine++) {
      ctx.strokeStyle = `rgba(0,0,0,${0.05 + trnd() * 0.08})`;
      ctx.lineWidth = 1 + trnd() * 1.4;
      const gx = p * plankW + 4 + trnd() * (plankW - 8);
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.bezierCurveTo(gx + 2, 80, gx - 2, 170, gx + 1, 256);
      ctx.stroke();
    }
    if (trnd() < 0.7) {
      const kx = p * plankW + 8 + trnd() * 16;
      const ky = trnd() * 256;
      ctx.strokeStyle = 'rgba(0,0,0,0.28)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(kx, ky, 3.4, 5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(kx, ky, 1.3, 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = dark;
    ctx.fillRect(p * plankW, 0, 2.4, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(p * plankW + 2.4, 0, 1.4, 256);
  }
  return kitTexture(c, true);
}

/** Roof tiles: staggered rows with per-tile shading. */
export function roofTileTexture(base: string, dark: string, size = 256): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size);
  const S = size / 256;
  ctx.scale(S, S);
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, 256, 256);
  const tw = 32, th = 26;
  for (let row = 0; row < 256 / th + 1; row++) {
    const off = row % 2 === 0 ? 0 : tw / 2;
    for (let col = -1; col < 256 / tw + 1; col++) {
      const x = col * tw + off;
      const y = row * th;
      ctx.fillStyle = base;
      ctx.beginPath();
      ctx.moveTo(x + 1, y);
      ctx.lineTo(x + tw - 1, y);
      ctx.lineTo(x + tw - 1, y + th - 5);
      ctx.quadraticCurveTo(x + tw / 2, y + th + 3, x + 1, y + th - 5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.20)';
      ctx.fillRect(x + 4, y + 2, 5, th - 8);
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(x + tw - 7, y + 2, 4, th - 8);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, row * th + th - 3, 256, 3);
  }
  return kitTexture(c, true);
}

/** Horizontal shingles. */
export function shingleTexture(base: string, dark: string, size = 256): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size);
  const S = size / 256;
  ctx.scale(S, S);
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, 256, 256);
  const sh = 30;
  for (let row = 0; row < 256 / sh + 1; row++) {
    const y = row * sh;
    ctx.fillStyle = base;
    ctx.fillRect(0, y, 256, sh - 4);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(0, y, 256, 3);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, y + sh - 6, 256, 3);
    const off = row % 2 === 0 ? 0 : 24;
    ctx.fillStyle = 'rgba(0,0,0,0.20)';
    for (let x = off; x < 256; x += 48) ctx.fillRect(x, y, 2.4, sh - 4);
  }
  return kitTexture(c, true);
}

/** Awning stripes. */
export function awningStripeTexture(c1: string, c2: string, size = 256): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size);
  const S = size / 256;
  ctx.scale(S, S);
  const sw = 32;
  for (let i = 0; i < 256 / sw; i++) {
    ctx.fillStyle = i % 2 === 0 ? c1 : c2;
    ctx.fillRect(i * sw, 0, sw, 256);
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(i * sw, 0, 3, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(i * sw + 3, 0, 4, 256);
  }
  // scalloped bottom shading
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.fillRect(0, 240, 256, 16);
  return kitTexture(c, true);
}

/** Barn door: red planks + white frame + X brace (drawn, complements geometry trim). */
export function barnDoorTexture(size = 256): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size);
  const S = size / 256;
  ctx.scale(S, S);
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, 0, 256, 256);
  for (let p = 0; p < 8; p++) {
    ctx.fillStyle = p % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(p * 32, 0, 32, 256);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(p * 32, 0, 2.4, 256);
  }
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 14;
  ctx.strokeRect(9, 9, 238, 238);
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(14, 14);
  ctx.lineTo(242, 242);
  ctx.moveTo(242, 14);
  ctx.lineTo(14, 242);
  ctx.stroke();
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(118, 118, 20, 20);
  return kitTexture(c, false);
}

/** Abstract shop sign board — shapes/bars only, NO brand text. */
export function shopSignTexture(accent: string, size = 256): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size);
  const S = size / 256;
  ctx.scale(S, S);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 240, 240);
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(64, 78, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(64, 78, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.fillRect(112, 56, 112, 18);
  ctx.fillRect(112, 86, 82, 14);
  ctx.globalAlpha = 0.55;
  ctx.fillRect(36, 140, 184, 16);
  ctx.fillRect(36, 170, 140, 14);
  ctx.fillRect(36, 198, 164, 14);
  ctx.globalAlpha = 1;
  return kitTexture(c, false);
}

/** Straw thatch streaks. */
export function thatchTexture(size = 256): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size);
  const S = size / 256;
  ctx.scale(S, S);
  ctx.fillStyle = '#b45309';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const x = trnd() * 256;
    const y = trnd() * 256;
    const len = 14 + trnd() * 30;
    ctx.strokeStyle = trnd() < 0.5 ? 'rgba(253,224,71,0.35)' : 'rgba(120,53,15,0.4)';
    ctx.lineWidth = 1 + trnd() * 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (trnd() - 0.5) * 6, y + len);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  for (let y = 30; y < 256; y += 42) ctx.fillRect(0, y, 256, 4);
  return kitTexture(c, true);
}

/** Igloo ice blocks with seams. */
export function iceBlockTexture(size = 256): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size);
  const S = size / 256;
  ctx.scale(S, S);
  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(0, 0, 256, 256);
  const bh = 36;
  for (let row = 0; row < 256 / bh + 1; row++) {
    const y = row * bh;
    const off = row % 2 === 0 ? 0 : 34;
    for (let x = -34 + off; x < 256; x += 68) {
      const grad = ctx.createLinearGradient(x, y, x, y + bh);
      grad.addColorStop(0, '#f8fafc');
      grad.addColorStop(1, '#bae6fd');
      ctx.fillStyle = grad;
      ctx.fillRect(x + 2, y + 2, 64, bh - 4);
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fillRect(x + 6, y + 5, 20, 5);
    }
  }
  ctx.strokeStyle = 'rgba(56,189,248,0.55)';
  ctx.lineWidth = 3;
  for (let y = 0; y <= 256; y += bh) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  return kitTexture(c, true);
}

/** Crate: planks + frame + diagonal brace. */
export function crateTexture(size = 256): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size);
  const S = size / 256;
  ctx.scale(S, S);
  ctx.fillStyle = '#d97706';
  ctx.fillRect(0, 0, 256, 256);
  for (let p = 0; p < 5; p++) {
    ctx.fillStyle = p % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(0, p * 52, 256, 52);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(0, p * 52, 256, 3);
  }
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 20;
  ctx.strokeRect(12, 12, 232, 232);
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(16, 240);
  ctx.lineTo(240, 16);
  ctx.stroke();
  ctx.fillStyle = '#451a03';
  [[24, 24], [232, 24], [24, 232], [232, 232]].forEach(([x, y]) => {
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();
  });
  return kitTexture(c, false);
}

/** Barrel staves + metal hoops (v runs up the lathe). */
export function barrelTexture(size = 256): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size);
  const S = size / 256;
  ctx.scale(S, S);
  ctx.fillStyle = '#b45309';
  ctx.fillRect(0, 0, 256, 256);
  for (let p = 0; p < 10; p++) {
    ctx.fillStyle = p % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(p * 26, 0, 26, 256);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(p * 26, 0, 2.4, 256);
  }
  [26, 118, 210].forEach((y) => {
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, y, 256, 16);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(0, y, 256, 4);
  });
  return kitTexture(c, true);
}

/** Sandstone strata for mesas. */
export function sandstoneTexture(size = 256): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size);
  const S = size / 256;
  ctx.scale(S, S);
  const bands: [number, string][] = [
    [0, '#b45309'], [42, '#d97706'], [86, '#9a3412'], [128, '#f59e0b'], [170, '#b45309'], [214, '#92400e'],
  ];
  bands.forEach(([y, col], i) => {
    const nextY = i + 1 < bands.length ? bands[i + 1][0] : 256;
    ctx.fillStyle = col;
    ctx.fillRect(0, y, 256, nextY - y);
  });
  for (let i = 0; i < 500; i++) {
    ctx.fillStyle = trnd() < 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(trnd() * 256, trnd() * 256, 3 + trnd() * 9, 2);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  bands.forEach(([y]) => ctx.fillRect(0, y, 256, 3));
  return kitTexture(c, true);
}

/** Greenhouse glass panes grid. */
export function greenhouseTexture(size = 256): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size);
  const S = size / 256;
  ctx.scale(S, S);
  ctx.fillStyle = '#a5f3fc';
  ctx.fillRect(0, 0, 256, 256);
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, 'rgba(255,255,255,0.55)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.05)');
  grad.addColorStop(1, 'rgba(14,165,233,0.25)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 7;
  for (let i = 0; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 64, 0);
    ctx.lineTo(i * 64, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * 64);
    ctx.lineTo(256, i * 64);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.beginPath();
  ctx.moveTo(30, 256);
  ctx.lineTo(110, 0);
  ctx.lineTo(150, 0);
  ctx.lineTo(70, 256);
  ctx.closePath();
  ctx.fill();
  return kitTexture(c, true);
}

/** Door with frame + panels + handle (for house/cabin fronts). */
export function doorTexture(base: string, size = 256): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size);
  const S = size / 256;
  ctx.scale(S, S);
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = base;
  ctx.fillRect(18, 10, 220, 246);
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 5;
  ctx.strokeRect(44, 36, 168, 92);
  ctx.strokeRect(44, 150, 168, 84);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(50, 42, 156, 12);
  ctx.fillRect(50, 156, 156, 12);
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(204, 138, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#a16207';
  ctx.beginPath();
  ctx.arc(204, 138, 5, 0, Math.PI * 2);
  ctx.fill();
  return kitTexture(c, false);
}
