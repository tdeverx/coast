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

/** Coast: Firefox's engine. The others name it too, but only as what they are like. */
export function isGecko(): boolean {
  return typeof navigator !== "undefined" && /\bGecko\/\d/.test(navigator.userAgent ?? "");
}

/** Coast: Safari's engine, which is every browser on an iPhone. A worker can't tell, and says no. */
export function isAppleEngine(): boolean {
  return typeof navigator !== "undefined" && (navigator.vendor ?? "").startsWith("Apple");
}

/**
 * Coast: where a WebGL canvas that is an element is cheaper to show than an `ImageBitmap` of one that isn't. Not on an
 * iPhone or iPad: it hasn't been timed there, and they have little memory for one more canvas.
 */
export function showsFromElement(): boolean {
  return isGecko() || (isAppleEngine() && !isAppleTouchDevice());
}
