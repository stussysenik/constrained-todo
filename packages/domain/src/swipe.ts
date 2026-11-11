import type { Resolution } from './task';

/**
 * Gesture geometry, extracted from the gesture handler on purpose: the swipe
 * decision is the part worth unit testing, the 60fps parts are not.
 */

/** Fraction of the row width the finger must travel to arm the action. */
export const SWIPE_THRESHOLD_RATIO = 0.34;

/** A fast flick arms the action before the finger travels the full distance. */
export const SWIPE_VELOCITY_THRESHOLD = 900;

/** Ignore sub-pixel noise so a tap never reads as a micro-swipe. */
export const SWIPE_DEAD_ZONE = 6;

/** How far the row can follow the finger, in multiples of its width. */
export const SWIPE_OVERSHOOT_RATIO = 1.15;

export interface SwipeInput {
  readonly dx: number;
  readonly velocityX: number;
  readonly width: number;
}

export interface SwipeState {
  /** Intent derived from direction; `null` inside the dead zone. */
  readonly intent: Resolution | null;
  /** True once releasing would commit `intent`. */
  readonly armed: boolean;
  /** 0 → 1 progress toward the arming threshold. Drives label opacity. */
  readonly progress: number;
  /** Clamped offset the row should be drawn at, in points. */
  readonly translation: number;
}

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

/**
 * One pure function drives the row's visuals and its commit decision, so the
 * two can never disagree. Right arms `done`, left arms `abandoned`.
 */
export function resolveSwipe({ dx, velocityX, width }: SwipeInput): SwipeState {
  const safeWidth = Math.max(width, 1);
  const overshoot = safeWidth * SWIPE_OVERSHOOT_RATIO;
  const translation = clamp(dx, -overshoot, overshoot);

  if (Math.abs(dx) < SWIPE_DEAD_ZONE) {
    return { intent: null, armed: false, progress: 0, translation };
  }

  const intent: Resolution = dx > 0 ? 'done' : 'abandoned';
  const towardIntent = Math.sign(velocityX) === Math.sign(dx);
  const flicked = towardIntent && Math.abs(velocityX) >= SWIPE_VELOCITY_THRESHOLD && Math.abs(dx) > SWIPE_DEAD_ZONE;
  const progress = clamp(Math.abs(dx) / (safeWidth * SWIPE_THRESHOLD_RATIO), 0, 1);

  return { intent, armed: flicked || progress >= 1, progress, translation };
}

/** Where the row lands after release. Matches the spring used in the UI. */
export function restingOffsetFor(intent: Resolution, width: number): number {
  const distance = Math.max(width, 1);
  return intent === 'done' ? distance : -distance;
}
