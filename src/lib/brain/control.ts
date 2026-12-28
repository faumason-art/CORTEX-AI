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
  };
}
