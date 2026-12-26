/**
 * The only feature detection in the library, and only for how motion is paced and drawn on iOS.
 *
 * Desktop WebKit can expose GestureEvent for trackpad gestures. Only run the timer,
 * and controllers on Apple touch devices, including desktop-mode iPads.
 */

export const supportsIOSPacing = (): boolean =>
  typeof window !== "undefined" && "GestureEvent" in window && isAppleTouchDevice();

export function isAppleTouchDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  if (/\b(iPhone|iPad|iPod)\b/.test(navigator.userAgent)) return true;
  return navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
}

/**
 * Coast: whether glass is shown from a WebGL canvas that is an element (see `createSheet`), not from an `ImageBitmap`.
 * Everywhere but on an iPhone or iPad: it hasn't been tried there, and they have little memory for one more canvas.
 * This is all that is told apart by where it runs. Every other browser gets the same.
 */
export const showsFromElement = (): boolean => !isAppleTouchDevice();
