/* Timing and geometry settings for the 2D generation preview. */
export const CANCEL_FADE_MS = 200;
export const CORNER_PX = 14;
export const FADE_IN_MS = 300;
export const FINISH_FADE_MS = 300;
export const MAX_DT_MS = 33.3;
export const PHASE_B_MS = 400;
export const PREVIEW_MIX_MS = 180;
export const PROGRESS_RATE = 6;
export const REVEAL_MS = 300;
export const SPEED = { min: 0.06, max: 0.24, maxAccel: 1.6 } as const;
export function cappedBackingScale(cssW: number, cssH: number, dpr: number, maxPixels = 2_500_000): number {
  const area = Math.max(1, cssW) * Math.max(1, cssH);
  return Math.max(0.05, Math.min(dpr, Math.sqrt(maxPixels / area)));
}

export const CANVAS2D = {
  particles: 600,
  frameMinMs: 32,
  dprCap: 1.0,
  blurMaxPx: 4,
  dashW: 1.5,
  dashH: 4,
} as const;
