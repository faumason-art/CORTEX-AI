export type BrainControl = {
  dragging: boolean;
  dx: number;
  dy: number;
  px: number;
  py: number;
  recenterRequested: boolean;
  /** Set while the welcome transition is running so auto-orbit eases out. */
  launching: boolean;
  /** Accumulated drag travel (kept for interface compatibility). */
  exploration: number;
  /** True once the 3D brain rig has published its first projection. */
  ready: boolean;
  /** Brain-space camera direction, used for front/rear question visibility. */
  cameraLocal: [number, number, number] | null;
  /** Camera projection × view × brain-world matrix, in Three.js column-major order. */
  viewProjection: number[] | null;
  /** Signed accumulated brain yaw (auto rotation + drag), used by orbiting questions. */
  orbitAngle: number;
  /** Monotonic orbital clock advanced by the 3D rig only while the page is visible. */
  orbitElapsed: number;
  /** True when the user prefers reduced motion; orbital drift and auto-spin stop. */
  reducedMotion: boolean;
};

export function createBrainControl(): BrainControl {
  return {
    dragging: false,
    dx: 0,
    dy: 0,
    px: 0,
    py: 0,
    recenterRequested: false,
    launching: false,
    exploration: 0,
    ready: false,
    cameraLocal: null,
    viewProjection: null,
    orbitAngle: 0,
    orbitElapsed: 0,
    reducedMotion: false,
  };
}
