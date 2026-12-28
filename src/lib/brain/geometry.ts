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
 * Gyral folding field in [0, 1]. Domain-warped ridged noise folds the surface
 * into curved gyri separated by sharp sulci; the contour shader draws a fine
 * neural line along each fold valley.
 */
function foldField(n: SimplexNoise, x: number, y: number, z: number): number {
  const wx = x + 0.2 * n.noise(x * 1.8 + 11.3, y * 1.8 - 4.1, z * 1.8 + 7.7);
  const wy = y + 0.2 * n.noise(x * 1.8 - 3.9, y * 1.8 + 9.2, z * 1.8 - 1.4);
  const wz = z + 0.2 * n.noise(x * 1.8 + 5.1, y * 1.8 + 2.2, z * 1.8 - 8.3);

  const a = Math.abs(n.noise(wx * 2.35 + 31.7, wy * 2.35 - 12.2, wz * 2.35 + 4.9));
  const b = Math.abs(n.noise(wx * 4.15 - 7.3, wy * 4.15 + 21.4, wz * 4.15 + 13.6));
  const c = Math.abs(n.noise(wx * 6.9 + 3.3, wy * 6.9 - 5.8, wz * 6.9 + 27.1));

  const f =
    0.55 * Math.pow(a, 0.62) +
    0.3 * Math.pow(b, 0.62) +
    0.15 * Math.pow(c, 0.58);
  return clamp(f, 0, 1);
}

/**
 * One cerebral hemisphere: an ellipsoid with a tapered frontal pole, bulging
 * temporal lobe, a flattened medial wall and folded grey-matter relief.
 * sign = +1 builds the right hemisphere (+X), -1 the left.
 */
function buildHemisphere(sign: 1 | -1, seed: number): THREE.BufferGeometry {
  const base = weldGeometry(new THREE.IcosahedronGeometry(1, 46));
  const pos = base.getAttribute("position") as THREE.BufferAttribute;
  const count = pos.count;

  const positions = new Float32Array(count * 3);
  const folds = new Float32Array(count);
  const n = new SimplexNoise(seed);

  for (let i = 0; i < count; i++) {
    const dx = pos.getX(i);
    const dy = pos.getY(i);
    const dz = pos.getZ(i);
    const len = Math.hypot(dx, dy, dz) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const uz = dz / len;

    // Base ellipsoid (front = +Z).
    let x = ux * 0.655;
    let y = uy * 0.68;
    let z = uz * 0.9;

    // Frontal taper toward the frontal pole.
    const front = smoothstep(0.02, 0.95, uz);
    x *= 1 - 0.21 * front;
    y *= 1 - 0.075 * front;
    y -= 0.02 * front * front;

    // Temporal lobe bulge (infero-lateral, slightly forward).
    const tl = lobe(ux, uy, uz, 0.88, -0.42, 0.12, 0.52);
    x += 0.085 * tl;
    y -= 0.055 * tl;
    z -= 0.02 * tl;

    // Parietal bulge on top.
    const pl = lobe(ux, uy, uz, 0.15, 0.95, -0.25, 0.5);
    y += 0.045 * pl;

    // Occipital silhouette (fractionally fuller at the back).
    const ol = lobe(ux, uy, uz, 0.25, 0.05, -0.97, 0.5);
    z -= 0.035 * ol;

    // Flatten the medial wall so the longitudinal fissure reads as a clean seam.
    const T = 0.05;
    const K = 0.085;
    const u = x - T;
    const xf = T + 0.5 * (u + Math.sqrt(u * u + K * K)) - 0.5 * K;

    const qx = sign * xf;
    const qy = y;
    const qz = z;

    const fold = foldField(n, xf + (sign < 0 ? 0.09 : 0), qy, qz);
    const atten = 0.32 + 0.68 * smoothstep(0.01, 0.17, xf);
    const disp = 0.118 * atten * (fold - 0.46);

    const qLen = Math.hypot(qx, qy, qz) || 1e-5;
    positions[i * 3] = qx + (qx / qLen) * disp;
    positions[i * 3 + 1] = qy + (qy / qLen) * disp;
    positions[i * 3 + 2] = qz + (qz / qLen) * disp;
    folds[i] = fold;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("aFold", new THREE.BufferAttribute(folds, 1));
  geo.setIndex(base.getIndex());
  geo.computeVertexNormals();
  return geo;
}

/** Cerebellum lobe with folia (fine horizontal ridges) and a tucked top surface. */
function buildCerebellum(sign: 1 | -1, seed: number): THREE.BufferGeometry {
  const base = weldGeometry(new THREE.IcosahedronGeometry(1, 22));
  const pos = base.getAttribute("position") as THREE.BufferAttribute;
  const count = pos.count;

  const positions = new Float32Array(count * 3);
  const folds = new Float32Array(count);
  const n = new SimplexNoise(seed);

  for (let i = 0; i < count; i++) {
    const dx = pos.getX(i);
    const dy = pos.getY(i);
    const dz = pos.getZ(i);
    const len = Math.hypot(dx, dy, dz) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const uz = dz / len;

    let lx = ux * 0.335;
    let ly = uy * 0.255;
    let lz = uz * 0.4;

    // Tuck and taper the top where the lobes tuck under the occipital lobe.
    const top = smoothstep(-0.25, 1, uy);
    if (uy > 0) ly *= 0.86;
    lx *= 1 - 0.12 * top;

    // Folia: layered horizontal ridges warped gently.
    const warp = n.noise(lx * 4 + 3.1, ly * 4, lz * 4 - 5.2);
    const stripe = 0.5 + 0.5 * Math.sin(ly * 92 + warp * 2.6 + lz * 10);
    const broad = 0.5 + 0.5 * Math.sin(ly * 46 + warp * 1.8 + lz * 5);
    const fold = clamp(0.62 * stripe + 0.38 * broad, 0, 1);

    const disp = 0.026 * (fold - 0.5);
    lx += ux * disp;
    ly += uy * disp;
    lz += uz * disp;

    positions[i * 3] = sign * (0.295 + lx);
    positions[i * 3 + 1] = -0.475 + ly;
    positions[i * 3 + 2] = -0.655 + lz;
    folds[i] = fold;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("aFold", new THREE.BufferAttribute(folds, 1));
  geo.setIndex(base.getIndex());
  geo.computeVertexNormals();
  return geo;
}

/** Brainstem: lathe profile of the tapered column, angled forward like real anatomy. */
function buildStem(): THREE.BufferGeometry {
  const profile: [number, number][] = [
    [0.0, 0.36],
    [0.13, 0.345],
    [0.195, 0.29],
    [0.212, 0.2],
    [0.2, 0.06],
    [0.172, -0.1],
    [0.145, -0.22],
    [0.115, -0.3],
    [0.07, -0.345],
    [0.0, -0.36],
  ];
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, 56);
  geo.rotateX(0.32);
  geo.translate(0, -0.72, -0.33);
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
      if (fn.getX(i) < 0.53) continue;
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      if (Math.abs(x) < 0.21) continue;
      if (y < -0.4) continue;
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
  const minGap = 0.15;
  for (const c of candidates) {
    if (nodes.length >= 88) break;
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
      gold: rng() < 0.22,
      hemi: c.hemi,
    });
  }

  // --- Arc connections between nearby node ridges --------------------------
  const nodeV = nodes.map((n) => new THREE.Vector3(...n.p));
  const arcs: NeuralArc[] = [];
  const usedPairs = new Set<string>();
  const rng2 = mulberry32(909);

  for (let i = 0; i < nodes.length && arcs.length < 96; i++) {
    const a = nodeV[i];
    const neighbours = nodeV
      .map((b, j) => ({ j, d: a.distanceTo(b) }))
      .filter((o) => o.j !== i && o.d > 0.24 && o.d < 0.68)
      .sort((x, y) => x.d - y.d);

    let made = 0;
    for (const o of neighbours) {
      if (made >= 2 || arcs.length >= 96) break;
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
        radius: 0.022 + rng2() * 0.013,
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
