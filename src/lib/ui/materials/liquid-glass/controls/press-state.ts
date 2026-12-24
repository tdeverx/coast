// Shared with the floating-panel morph: it picks up the exact last trigger pose.
import type { PressFrame, Rect } from '../vendor';
import type { Ahead } from '../vendor/scene/ios/forecast';

export const pressBodies = new WeakMap<Element, Rect>();
export const pressAhead = new WeakMap<Element, Ahead<PressFrame>>();
