export type BrainControl = {
  dragging: boolean;
  dx: number;
  dy: number;
  px: number;
  py: number;
  recenterRequested: boolean;
  /** Set while the welcome transition is running so auto-orbit eases out. */
  launching: boolean;
  /** Accumulated drag/exploration travel used to reveal questions gradually. */
  exploration: number;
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
  };
}
