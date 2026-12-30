import * as THREE from "three";
import { SimplexNoise, mulberry32 } from "./noise";

export type Vec3 = [number, number, number];

export type NeuralNode = { p: Vec3; gold: boolean; hemi: number };
export type NeuralArc = {
  a: Vec3;
  b: Vec3;
  c: Vec3;
  speed: number;
  phase: number;
  radius: number;
};

export type BrainData = {
  hemispheres: THREE.BufferGeometry[];
  cerebellum: THREE.BufferGeometry[];
  stem: THREE.BufferGeometry;
  nodes: NeuralNode[];
  arcs: NeuralArc[];
};

const clamp = THREE.MathUtils.clamp;

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Smooth bump centred on a unit-sphere direction. */
function lobe(
  ux: number,
  uy: number,
  uz: number,
  tx: number,
  ty: number,
  tz: number,
  width: number,
): number {
  const l = Math.hypot(tx, ty, tz) || 1;
  const d = (ux * tx + uy * ty + uz * tz) / l;
  const c = clamp((d - (1 - width)) / width, 0, 1);
  return c * c * (3 - 2 * c);
}

/** Weld duplicate vertices of a non-indexed polyhedron (quantised position key). */
function weldGeometry(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const map = new Map<string, number>();
  const vertices: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const key = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`;
    let idx = map.get(key);
    if (idx === undefined) {
      idx = vertices.length / 3;
      vertices.push(x, y, z);
      map.set(key, idx);
    }
    indices.push(idx);
  }
  const welded = new THREE.BufferGeometry();
  welded.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  welded.setIndex(indices);
  return welded;
}

/**
 * Flip triangle winding. Mirroring a closed mesh through its X axis reverses
 * its orientation; culling then removes the outside faces and leaves what look
 * like holes. Reversing the index order restores outward normals.
 */
function reverseWinding(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const idx = geo.getIndex();
  if (!idx) return geo;
  for (let i = 0; i < idx.count; i += 3) {
    const b = idx.getX(i + 1);
    idx.setX(i + 1, idx.getX(i + 2));
    idx.setX(i + 2, b);
  }
  idx.needsUpdate = true;
  return geo;
}

function groove(value: number, width: number): number {
  const t = value / width;
  return Math.exp(-t * t);
}

/**
 * Gyral folding field in [0, 1]. Domain-warped ridged noise, stretched along
 * the anterior–posterior axis, forms curved gyri; named fissures anchor the
 * surface anatomically. The contour shader draws a fine neural line along each
 * fold valley.
 */
function foldField(
  n: SimplexNoise,
  x: number,
  y: number,
  z: number,
  ux: number,
  uy: number,
  uz: number,
): number {
  const wx = x + 0.15 * n.noise(x * 1.55 + 11.3, y * 1.55 - 4.1, z * 1.55 + 7.7);
  const wy = y + 0.14 * n.noise(x * 1.55 - 3.9, y * 1.55 + 9.2, z * 1.55 - 1.4);
  const wz = z + 0.17 * n.noise(x * 1.55 + 5.1, y * 1.55 + 2.2, z * 1.55 - 8.3);

  // Anisotropic bands: broad gyri elongated front-to-back and tightened across
  // the crown. Frequencies stay low so each fold reads as one clean ridge.
  const a = Math.abs(n.noise(wx * 1.42 + 31.7, wy * 1.98 - 12.2, wz * 1.2 + 4.9));
  const b = Math.abs(n.noise(wx * 2.92 - 7.3, wy * 3.85 + 21.4, wz * 2.55 + 13.6));

  let f = 0.7 * Math.pow(a, 0.66) + 0.3 * Math.pow(b, 0.68);

  const lateral = smoothstep(0.22, 0.72, Math.abs(ux));

  // Sylvian fissure: the deep lateral groove separating the temporal lobe.
  const sylvian =
    groove(uy + 0.38 * uz - 0.03, 0.075) *
    lateral *
    smoothstep(-0.72, -0.38, uz);
  f -= 0.32 * sylvian;

  // Central sulcus: descending forward across the superior lateral surface.
  const central =
    groove(uz + 0.08 - 0.3 * Math.abs(ux), 0.066) *
    smoothstep(0.08, 0.5, uy) *
    smoothstep(0.12, 0.58, Math.abs(ux));
  f -= 0.22 * central;

  // Superior temporal sulcus, parallel and below the Sylvian fissure.
  const temporal =
    groove(uy + 0.38 * uz + 0.2, 0.058) *
    lateral *
    smoothstep(-0.35, 0.2, uz);
  f -= 0.11 * temporal;

  // Parieto-occipital groove on the posterior crown.
  const parieto =
    groove(uz + 0.59 - 0.1 * Math.abs(ux), 0.06) *
    smoothstep(0.12, 0.55, uy) *
    smoothstep(0.15, 0.55, Math.abs(ux));
  f -= 0.13 * parieto;

  return clamp(f, 0.02, 1);
}

/**
 * One cerebral hemisphere built as a closed, smooth ellipsoid centred just
 * laterally of the midline. Unlike the old softplus wall, every sphere
 * direction maps continuously to a real surface patch, so the hemisphere is a
 * watertight solid with a natural longitudinal fissure between the pair.
 * sign = +1 builds the right hemisphere (+X), -1 the left.
 */
function buildHemisphere(
  sign: 1 | -1,
  seed: number,
  detail = 40,
): THREE.BufferGeometry {
  const base = weldGeometry(new THREE.IcosahedronGeometry(1, detail));
  const pos = base.getAttribute("position") as THREE.BufferAttribute;
  const count = pos.count;

  const positions = new Float32Array(count * 3);
  const folds = new Float32Array(count);
  const colors = new Float32Array(count * 3);
  const n = new SimplexNoise(seed);

  for (let i = 0; i < count; i++) {
    const dx = pos.getX(i);
    const dy = pos.getY(i);
    const dz = pos.getZ(i);
    const len = Math.hypot(dx, dy, dz) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const uz = dz / len;

    // Base ellipsoid (front = +Z), tuned to human cerebral proportions:
    // longer front-to-back, broader temporally, and slightly lower on the crown.
    let xShape = ux;
    let y = uy * 0.642;
    let z = uz * 0.91;

    // Fuller frontal lobe with a softer taper toward the frontal pole.
    const front = smoothstep(0, 0.95, uz);
    xShape *= 1 - 0.105 * front;
    y *= 1 - 0.12 * front;
    y -= 0.05 * front * front;

    // Temporal lobe: infero-lateral bulge extending forward and down.
    const tl = lobe(ux, uy, uz, 0.8, -0.34, 0.12, 0.5);
    xShape += 0.15 * tl;
    y -= 0.066 * tl;
    z += 0.038 * tl;

    // Temporal pole projection.
    const tpole = lobe(ux, uy, uz, 0.62, -0.4, 0.72, 0.4);
    xShape += 0.028 * tpole;
    z += 0.04 * tpole;

    // Full parietal crown.
    const pl = lobe(ux, uy, uz, 0.28, 0.88, -0.36, 0.5);
    xShape += 0.036 * pl;
    y += 0.056 * pl;

    // Occipital pole projecting backward and narrowing slightly.
    const ol = lobe(ux, uy, uz, 0.22, 0.02, -0.97, 0.48);
    z -= 0.075 * ol;
    xShape *= 1 - 0.1 * ol;

    // Flatten the tentorial underside.
    const under = smoothstep(0.3, 0.95, -uy);
    xShape *= 1 - 0.05 * under;
    y += 0.06 * under;

    // Map the local lateral direction to a closed lobe that runs from a
    // rounded medial wall (near the midline) to the outer lateral surface.
    xShape = clamp(xShape, -1.02, 1.12);
    const hemCenterX = 0.37;
    const hemHalfWidth = 0.32;
    const localX = xShape * hemHalfWidth;
    const xf = hemCenterX + localX;

    const qy = y;
    const qz = z;

    const fold = foldField(n, xf, qy, qz, ux, uy, uz);
    const atten = 0.22 + 0.78 * smoothstep(0.055, 0.23, xf);

    // Deepen the named fissures in real geometry so the lobar structure reads
    // from every angle, not only through the contour lines.
    const lateral = smoothstep(0.22, 0.72, Math.abs(ux));
    const sylvian =
      groove(uy + 0.38 * uz - 0.03, 0.085) *
      lateral *
      smoothstep(-0.72, -0.38, uz);
    const central =
      groove(uz + 0.08 - 0.3 * Math.abs(ux), 0.074) *
      smoothstep(0.08, 0.5, uy) *
      smoothstep(0.12, 0.58, Math.abs(ux));
    const parieto =
      groove(uz + 0.59 - 0.1 * Math.abs(ux), 0.07) *
      smoothstep(0.12, 0.55, uy) *
      smoothstep(0.15, 0.55, Math.abs(ux));
    const major = Math.max(sylvian, central * 0.8, parieto * 0.68);

    // A tertiary noise field adds gentle surface relief inside each gyrus
    // while the contour shader continues to follow the calmer primary folds.
    const detail = Math.abs(
      n.noise(xf * 4.9 + 17.3, qy * 6.2 - 9.4, qz * 4.4 + 5.1),
    );

    // Keep the ventral surface calmer so the temporal silhouette and the
    // cerebellar contact read as smooth contours rather than spiky ridges.
    const ventral = 0.5 + 0.5 * smoothstep(-0.75, -0.25, qy);
    const disp =
      0.118 * atten * ventral * (fold - 0.47) -
      0.07 * atten * major * (0.55 + 0.45 * ventral) +
      0.016 * atten * ventral * (detail - 0.34);

    // Expand along the lobe's own outward radial direction so fold relief stays
    // consistent over the curved medial wall and the lateral surface.
    const radialLen = Math.hypot(localX, qy, qz) || 1e-5;
    const nx = localX / radialLen;
    const ny = qy / radialLen;
    const nz = qz / radialLen;

    const px = xf + nx * disp;
    positions[i * 3] = sign * px;
    positions[i * 3 + 1] = qy + ny * disp;
    positions[i * 3 + 2] = qz + nz * disp;
    folds[i] = clamp(fold - major * 0.55, 0, 1);

    // Silver vertex shading deepens valleys and major fissures without adding
    // any colour outside the existing platinum palette.
    const tone = clamp(
      (0.79 + 0.21 * smoothstep(0.06, 0.82, fold)) * (1 - 0.13 * major),
      0.62,
      1,
    );
    colors[i * 3] = tone;
    colors[i * 3 + 1] = tone;
    colors[i * 3 + 2] = tone;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("aFold", new THREE.BufferAttribute(folds, 1));
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.setIndex(base.getIndex());
  if (sign === -1) reverseWinding(geo);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** Cerebellum lobe with folia (fine horizontal ridges) and a tucked top surface. */
function buildCerebellum(
  sign: 1 | -1,
  seed: number,
  detail = 22,
): THREE.BufferGeometry {
  const base = weldGeometry(new THREE.IcosahedronGeometry(1, detail));
  const pos = base.getAttribute("position") as THREE.BufferAttribute;
  const count = pos.count;

  const positions = new Float32Array(count * 3);
  const folds = new Float32Array(count);
  const colors = new Float32Array(count * 3);
  const n = new SimplexNoise(seed);

  for (let i = 0; i < count; i++) {
    const dx = pos.getX(i);
    const dy = pos.getY(i);
    const dz = pos.getZ(i);
    const len = Math.hypot(dx, dy, dz) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const uz = dz / len;

    // Two hemisphaerium-like lobes tucked beneath the occipital region, with a
    // narrow midline cleft instead of overlapping solids.
    let lx = ux * 0.2;
    let ly = uy * 0.205;
    let lz = uz * 0.365;

    // Tuck and taper the top where the lobes sit under the occipital lobe.
    const top = smoothstep(-0.2, 1, uy);
    if (uy > 0) ly *= 0.82;
    lx *= 1 - 0.08 * top;

    // Folia: fine horizontal ridges with a broader lobular modulation. The
    // lower frequency keeps every ridge clean at reduced render resolution.
    const warp = n.noise(lx * 4 + 3.1, ly * 4, lz * 4 - 5.2);
    const stripe = 0.5 + 0.5 * Math.sin(ly * 80 + warp * 2.4 + lz * 6.0);
    const broad = 0.5 + 0.5 * Math.sin(ly * 32 + warp * 1.7 + lz * 3.2);
    const fold = clamp(0.6 * stripe + 0.4 * broad, 0, 1);

    const disp = 0.024 * (fold - 0.5);
    lx += ux * disp;
    ly += uy * disp;
    lz += uz * disp;

    positions[i * 3] = sign * (0.23 + lx);
    positions[i * 3 + 1] = -0.585 + ly;
    positions[i * 3 + 2] = -0.72 + lz;
    folds[i] = fold;

    const tone = clamp(0.78 + 0.22 * smoothstep(0.1, 0.85, fold), 0.64, 1);
    colors[i * 3] = tone;
    colors[i * 3 + 1] = tone;
    colors[i * 3 + 2] = tone;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("aFold", new THREE.BufferAttribute(folds, 1));
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.setIndex(base.getIndex());
  if (sign === -1) reverseWinding(geo);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Brainstem: a closed deformed ellipsoid with a broad pons near the top and a
 * tapered medulla below, angled forward like real anatomy. No lathe seam or
 * degenerate end cap.
 */
function buildStem(detail = 20): THREE.BufferGeometry {
  const base = weldGeometry(new THREE.IcosahedronGeometry(1, detail));
  const pos = base.getAttribute("position") as THREE.BufferAttribute;
  const count = pos.count;
  const positions = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const dx = pos.getX(i);
    const dy = pos.getY(i);
    const dz = pos.getZ(i);
    const len = Math.hypot(dx, dy, dz) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const uz = dz / len;

    // Latitude remapping gives a rounded cylindrical column rather than an
    // ellipsoid spindle, so the medulla ends in a blunt rounded tip.
    const t = clamp(Math.asin(clamp(uy, -1, 1)) / Math.PI + 0.5, 0, 1);
    const pons = Math.exp(-Math.pow((t - 0.67) / 0.2, 2));
    const medulla = smoothstep(0.04, 0.36, t) * (1 - smoothstep(0.4, 0.56, t));
    const midbrain = smoothstep(0.82, 0.96, t);

    let radius =
      0.096 + 0.028 * smoothstep(0.06, 0.36, t) + 0.082 * pons - 0.012 * midbrain;

    // Rounded superior/inferior caps.
    const edge = Math.abs(t * 2 - 1);
    const capStart = 0.76;
    if (edge > capStart) {
      const q = (edge - capStart) / (1 - capStart);
      radius *= Math.sqrt(Math.max(0, 1 - q * q));
    }

    const rho = Math.hypot(ux, uz);
    const hx = rho > 1e-5 ? ux / rho : 0;
    const hz = rho > 1e-5 ? uz / rho : 0;

    const px = hx * radius;
    const py = (t - 0.5) * 0.64;
    let pz = hz * radius * 0.9;

    // Basilar pons: a gentle ventral (+Z) bulge, plus a shallow median groove
    // down the medullary pyramids.
    pz += 0.06 * pons * smoothstep(-0.15, 0.85, hz);
    pz -=
      0.012 *
      medulla *
      Math.exp(-Math.pow(hx * 4.2, 2)) *
      smoothstep(0.25, 0.9, hz);

    positions[i * 3] = px;
    positions[i * 3 + 1] = py;
    positions[i * 3 + 2] = pz;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setIndex(base.getIndex());
  geo.computeVertexNormals();
  geo.rotateX(0.18);
  geo.translate(0, -0.65, -0.3);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** Build all geometry, neural nodes and arcs once. Deterministic. */
export function buildBrainData(lowPower = false): BrainData {
  const hemiDetail = lowPower ? 26 : 40;
  const cerebDetail = lowPower ? 18 : 22;
  const stemDetail = lowPower ? 14 : 20;
  const hemiR = buildHemisphere(1, 101, hemiDetail);
  const hemiL = buildHemisphere(-1, 137, hemiDetail);
  const cerebR = buildCerebellum(1, 53, cerebDetail);
  const cerebL = buildCerebellum(-1, 71, cerebDetail);
  const stem = buildStem(stemDetail);

  // --- Collect ridge candidates for glowing neural nodes -------------------
  type Cand = { p: Vec3; n: Vec3; hemi: number };
  const candidates: Cand[] = [];

  const collect = (geo: THREE.BufferGeometry, hemi: number) => {
    const p = geo.getAttribute("position") as THREE.BufferAttribute;
    const fn = geo.getAttribute("aFold") as THREE.BufferAttribute;
    const nrm = geo.getAttribute("normal") as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      if (fn.getX(i) < 0.55) continue;
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      if (Math.abs(x) < 0.26) continue;
      if (y < -0.35) continue;
      candidates.push({
        p: [x, y, z],
        n: [nrm.getX(i), nrm.getY(i), nrm.getZ(i)],
        hemi,
      });
    }
  };
  collect(hemiR, 1);
  collect(hemiL, -1);

  const rng = mulberry32(4242);
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = candidates[i];
    candidates[i] = candidates[j];
    candidates[j] = t;
  }

  const nodes: NeuralNode[] = [];
  const minGap = 0.3;
  for (const c of candidates) {
    if (nodes.length >= 24) break;
    let ok = true;
    for (const existing of nodes) {
      const dx = existing.p[0] - c.p[0];
      const dy = existing.p[1] - c.p[1];
      const dz = existing.p[2] - c.p[2];
      if (dx * dx + dy * dy + dz * dz < minGap * minGap) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    nodes.push({
      p: [
        c.p[0] + c.n[0] * 0.018,
        c.p[1] + c.n[1] * 0.018,
        c.p[2] + c.n[2] * 0.018,
      ],
      gold: rng() < 0.14,
      hemi: c.hemi,
    });
  }

  // --- Arc connections between nearby node ridges --------------------------
  const nodeV = nodes.map((n) => new THREE.Vector3(...n.p));
  const arcs: NeuralArc[] = [];
  const usedPairs = new Set<string>();
  const rng2 = mulberry32(909);

  for (let i = 0; i < nodes.length && arcs.length < 36; i++) {
    const a = nodeV[i];
    const neighbours = nodeV
      .map((b, j) => ({ j, d: a.distanceTo(b) }))
      .filter((o) => o.j !== i && o.d > 0.3 && o.d < 0.84)
      .sort((x, y) => x.d - y.d);

    let made = 0;
    for (const o of neighbours) {
      if (made >= 2 || arcs.length >= 36) break;
      const key = i < o.j ? `${i}-${o.j}` : `${o.j}-${i}`;
      if (usedPairs.has(key)) continue;
      const sameHemi = nodes[i].hemi === nodes[o.j].hemi;
      if (!sameHemi && o.d < 0.42) continue;
      usedPairs.add(key);

      const b = nodeV[o.j];
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const mLen = mid.length() || 1;
      const lift = 0.085 + o.d * (sameHemi ? 0.22 : 0.35);
      const c = mid.clone().multiplyScalar((mLen + lift) / mLen);

      arcs.push({
        a: a.toArray(),
        b: b.toArray(),
        c: c.toArray(),
        speed: 0.15 + rng2() * 0.13,
        phase: rng2(),
        radius: 0.016 + rng2() * 0.009,
      });
      made++;
    }
  }

  return {
    hemispheres: [hemiR, hemiL],
    cerebellum: [cerebR, cerebL],
    stem,
    nodes,
    arcs,
  };
}
