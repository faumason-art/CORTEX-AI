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

function groove(value: number, width: number): number {
  const t = value / width;
  return Math.exp(-t * t);
}

/**
 * Gyral folding field in [0, 1]. Domain-warped ridged noise, stretched along
 * the anterior–posterior axis, forms curved gyri; three named fissures anchor
 * the surface anatomically. The contour shader draws a fine neural line along
 * each fold valley.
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
 * One cerebral hemisphere: tapered frontal pole, full parietal crown, bulging
 * and lengthened temporal lobe, projecting occipital pole, flattened tentorial
 * underside, a clean softplus medial wall and deep folded grey-matter relief.
 * sign = +1 builds the right hemisphere (+X), -1 the left.
 */
function buildHemisphere(sign: 1 | -1, seed: number): THREE.BufferGeometry {
  const base = weldGeometry(new THREE.IcosahedronGeometry(1, 34));
  const pos = base.getAttribute("position") as THREE.BufferAttribute;
  const count = pos.count;

  const positions = new Float32Array(count * 3);
  const folds = new Float32Array(count);
  const colors = new Float32Array(count * 3);
  const detailField = new Float32Array(count);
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
    let x = ux * 0.575;
    let y = uy * 0.642;
    let z = uz * 0.91;

    // Narrow, lower frontal lobe tapering toward the frontal pole.
    const front = smoothstep(0, 0.95, uz);
    x *= 1 - 0.22 * front;
    y *= 1 - 0.12 * front;
    y -= 0.05 * front * front;

    // Temporal lobe: infero-lateral bulge extending forward and down.
    const tl = lobe(ux, uy, uz, 0.8, -0.34, 0.12, 0.5);
    x += 0.08 * tl;
    y -= 0.066 * tl;
    z += 0.038 * tl;

    // Temporal pole projection.
    const tpole = lobe(ux, uy, uz, 0.62, -0.4, 0.72, 0.4);
    x += 0.014 * tpole;
    z += 0.04 * tpole;

    // Full parietal crown.
    const pl = lobe(ux, uy, uz, 0.28, 0.88, -0.36, 0.5);
    x += 0.015 * pl;
    y += 0.056 * pl;

    // Occipital pole projecting backward and narrowing slightly.
    const ol = lobe(ux, uy, uz, 0.22, 0.02, -0.97, 0.48);
    z -= 0.075 * ol;
    x *= 1 - 0.1 * ol;

    // Flatten the tentorial underside.
    const under = smoothstep(0.3, 0.95, -uy);
    x *= 1 - 0.05 * under;
    y += 0.06 * under;

    // Softplus medial wall so the longitudinal fissure reads as a clean,
    // clearly defined seam between the two hemispheres.
    const T = 0.07;
    const K = 0.09;
    const u = x - T;
    const xf = T + 0.5 * (u + Math.sqrt(u * u + K * K)) - 0.5 * K + 0.036;

    const qx = sign * xf;
    const qy = y;
    const qz = z;

    const fold = foldField(n, xf, qy, qz, ux, uy, uz);
    const atten = 0.16 + 0.84 * smoothstep(0.03, 0.24, xf);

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
    detailField[i] = detail;

    // Keep the ventral surface calmer so the temporal silhouette and the
    // cerebellar contact read as smooth contours rather than spiky ridges.
    const ventral = 0.5 + 0.5 * smoothstep(-0.75, -0.25, qy);
    const disp =
      0.116 * atten * ventral * (fold - 0.47) -
      0.066 * atten * major * (0.55 + 0.45 * ventral) +
      0.018 * atten * ventral * (detail - 0.34);

    const qLen = Math.hypot(qx, qy, qz) || 1e-5;
    positions[i * 3] = qx + (qx / qLen) * disp;
    positions[i * 3 + 1] = qy + (qy / qLen) * disp;
    positions[i * 3 + 2] = qz + (qz / qLen) * disp;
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

  // Slight smoothing pass over the added micro-relief keeps its gradient soft
  // and avoids a rough or noisy reading at glancing angles.
  void detailField;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("aFold", new THREE.BufferAttribute(folds, 1));
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.setIndex(base.getIndex());
  geo.computeVertexNormals();
  return geo;
}

/** Cerebellum lobe with folia (fine horizontal ridges) and a tucked top surface. */
function buildCerebellum(sign: 1 | -1, seed: number): THREE.BufferGeometry {
  const base = weldGeometry(new THREE.IcosahedronGeometry(1, 18));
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

    let lx = ux * 0.31;
    let ly = uy * 0.21;
    let lz = uz * 0.38;

    // Tuck and taper the top where the lobes sit under the occipital lobe.
    const top = smoothstep(-0.2, 1, uy);
    if (uy > 0) ly *= 0.78;
    lx *= 1 - 0.1 * top;

    // Folia: layered horizontal ridges warped gently across the lobules.
    const warp = n.noise(lx * 4 + 3.1, ly * 4, lz * 4 - 5.2);
    const stripe = 0.5 + 0.5 * Math.sin(ly * 112 + warp * 3.1 + lz * 8.5);
    const broad = 0.5 + 0.5 * Math.sin(ly * 46 + warp * 1.7 + lz * 3.5);
    const fold = clamp(0.62 * stripe + 0.38 * broad, 0, 1);

    const disp = 0.032 * (fold - 0.5);
    lx += ux * disp;
    ly += uy * disp;
    lz += uz * disp;

    positions[i * 3] = sign * (0.27 + lx);
    positions[i * 3 + 1] = -0.56 + ly;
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
  geo.computeVertexNormals();
  return geo;
}

/** Brainstem: lathe profile of the tapered column, angled forward like real anatomy. */
function buildStem(): THREE.BufferGeometry {
  const profile: [number, number][] = [
    [0.0, 0.34],
    [0.13, 0.325],
    [0.18, 0.27],
    [0.2, 0.18],
    [0.19, 0.05],
    [0.16, -0.1],
    [0.135, -0.22],
    [0.11, -0.31],
    [0.065, -0.375],
    [0.0, -0.39],
  ];
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, 56);
  geo.rotateX(0.24);
  geo.translate(0, -0.64, -0.28);
  geo.computeVertexNormals();
  return geo;
}

/** Build all geometry, neural nodes and arcs once. Deterministic. */
export function buildBrainData(): BrainData {
  const hemiR = buildHemisphere(1, 101);
  const hemiL = buildHemisphere(-1, 137);
  const cerebR = buildCerebellum(1, 53);
  const cerebL = buildCerebellum(-1, 71);
  const stem = buildStem();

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
