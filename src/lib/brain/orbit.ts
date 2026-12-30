/**
 * Coordinated 3D orbital paths for CORTEX question bubbles.
 *
 * Each question receives a stable position on a non-planar shell around the
 * brain. The shell is sampled in the brain's local frame and projected through
 * the real camera matrix, so bubbles orbit with the brain's yaw instead of
 * floating on independent screen-space timers.
 */

export type OrbitAnchor = readonly [number, number, number];

export type OrbitPath = {
  /** Starting azimuth in the brain's local frame (0 = +Z / front). */
  azimuth: number;
  /** Starting elevation above the orbital equator, in radians. */
  latitude: number;
  /** Base orbital radius around the brain. */
  radius: number;
  /** Deterministic phase used for subtle independent drift. */
  phase: number;
  /** Very slow independent angular drift (rad/s). */
  driftRate: number;
  /** Elevation oscillation rate (rad/s). */
  verticalRate: number;
  /** Radial breathing amplitude (scene units). */
  radialAmplitude: number;
};

export type OrbitPoint = {
  x: number;
  y: number;
  z: number;
  azimuth: number;
  latitude: number;
  radius: number;
};

export type OrbitProjection = {
  x: number;
  y: number;
  ndcX: number;
  ndcY: number;
  facing: number;
  clipW: number;
};

export const ORBIT_SYNC_FACTOR = 0.105;
export const ORBIT_MAX_ACTIVE_DESKTOP = 4;
export const ORBIT_MAX_ACTIVE_COMPACT = 1;
export const ORBIT_FADE_IN_RATE = 1.35;
export const ORBIT_FADE_OUT_RATE = 0.44;
/** Minimum dwell that protects a readable bubble from being swapped out. */
export const ORBIT_MIN_READABLE_SECONDS = 4.2;

const TAU = Math.PI * 2;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function wrapAngle(angle: number) {
  return ((angle % TAU) + TAU) % TAU;
}

/**
 * Build stable orbital shells from the authored question anchors.
 * Azimuth and elevation are preserved so the original 360° distribution
 * remains intact, while radius and tiny elevation offsets add real depth.
 */
export function buildOrbitPaths(anchors: readonly OrbitAnchor[]): OrbitPath[] {
  return anchors.map((anchor, index) => {
    const [ax, ay, az] = anchor;
    const rawRadius = Math.hypot(ax, ay, az) || 1;
    const azimuth = wrapAngle(Math.atan2(ax, az));
    const baseLatitude = Math.asin(clamp(ay / rawRadius, -0.92, 0.92));
    const elevationOffset = ((index % 5) - 2) * 0.032;
    const radius = 1.76 + (index % 4) * 0.085 + (index % 3 === 0 ? 0.035 : 0);
    const phase = (index * 2.399963229728653) % TAU;

    return {
      azimuth,
      latitude: clamp(baseLatitude + elevationOffset, -0.68, 0.7),
      radius,
      phase,
      driftRate: 0.015 + (index % 4) * 0.0035,
      verticalRate: 0.16 + (index % 3) * 0.035,
      radialAmplitude: 0.035 + (index % 3) * 0.018,
    };
  });
}

/**
 * Sample a question's local 3D position.
 *
 * `orbitAngle` is the signed accumulated yaw of the brain (auto rotation plus
 * user dragging). A small shared factor adds coordinated orbital travel in the
 * same direction, while `elapsed` drives only a gentle independent drift.
 * Reduced-motion freezes the independent drift but still allows direct,
 * user-driven rotation to move the bubbles with the brain.
 */
export function sampleOrbitPoint(
  path: OrbitPath,
  orbitAngle: number,
  elapsed: number,
  reducedMotion = false,
): OrbitPoint {
  const idle = reducedMotion ? 0 : elapsed;
  const azimuth = path.azimuth + orbitAngle * ORBIT_SYNC_FACTOR + idle * path.driftRate;
  const latitude = clamp(
    path.latitude + Math.sin(idle * path.verticalRate + path.phase) * 0.045,
    -0.82,
    0.84,
  );
  const radius =
    path.radius + Math.sin(idle * path.verticalRate * 0.72 + path.phase) * path.radialAmplitude;
  const cosLat = Math.cos(latitude);

  return {
    x: radius * cosLat * Math.sin(azimuth),
    y: radius * Math.sin(latitude),
    z: radius * cosLat * Math.cos(azimuth),
    azimuth,
    latitude,
    radius,
  };
}

/**
 * Project a local brain-space point through the camera view-projection matrix.
 * `matrix` uses Three.js column-major order.
 */
export function projectOrbitPoint(
  point: Pick<OrbitPoint, "x" | "y" | "z">,
  matrix: readonly number[],
  cameraLocal: readonly [number, number, number],
): OrbitProjection | null {
  const { x, y, z } = point;
  const clipX = matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12];
  const clipY = matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13];
  const clipW = matrix[3] * x + matrix[7] * y + matrix[11] * z + matrix[15];
  if (clipW <= 0.05) return null;

  const length = Math.hypot(x, y, z) || 1;
  const facing =
    (x * cameraLocal[0] + y * cameraLocal[1] + z * cameraLocal[2]) / length;

  return {
    x: 0,
    y: 0,
    ndcX: clipX / clipW,
    ndcY: clipY / clipW,
    facing,
    clipW,
  };
}

/** Convert a projected orbit point to pixel coordinates in the stage. */
export function projectionToScreen(
  projection: OrbitProjection,
  width: number,
  height: number,
): OrbitProjection {
  return {
    ...projection,
    x: ((projection.ndcX + 1) / 2) * width,
    y: ((1 - projection.ndcY) / 2) * height,
  };
}

export type OrbitScreenFrame = {
  width: number;
  height: number;
  centerX: number;
  centerY: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  innerRx: number;
  innerRy: number;
  outerRx: number;
  outerRy: number;
};

export type OrbitPlacement = {
  x: number;
  y: number;
  angle: number;
  radial: number;
  visible: boolean;
};

/**
 * Map a real perspective projection onto a readable orbital ring around the
 * brain. The perspective supplies the orbital angle, depth and front/rear
 * facing; the ring keeps the bubble inside the stage and clear of the brain
 * without changing the brain's own rotation or camera motion. Points that
 * pass directly through the brain's projected centre are hidden instead of
 * snapping across it.
 */
export function placeOrbitProjection(
  projection: OrbitProjection,
  frame: OrbitScreenFrame,
): OrbitPlacement {
  const dx = projection.x - frame.centerX;
  const dy = projection.y - frame.centerY;
  const radial = Math.hypot(dx / frame.innerRx, dy / frame.innerRy);
  if (projection.facing <= 0.06 || radial < 0.16) {
    return {
      x: clamp(projection.x, frame.minX, frame.maxX),
      y: clamp(projection.y, frame.minY, frame.maxY),
      angle: 0,
      radial,
      visible: false,
    };
  }

  const angle = Math.atan2(dy, dx);
  const spread = clamp(0.6 + radial * 0.16, 0.72, 1);
  return {
    x: clamp(
      frame.centerX + Math.cos(angle) * frame.outerRx * spread,
      frame.minX,
      frame.maxX,
    ),
    y: clamp(
      frame.centerY + Math.sin(angle) * frame.outerRy * spread,
      frame.minY,
      frame.maxY,
    ),
    angle,
    radial: radial * spread,
    visible: true,
  };
}
