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

/** Coast: Safari's engine, which is every browser on an iPhone. A worker can't tell, and says no. */
export function isAppleEngine(): boolean {
  return typeof navigator !== "undefined" && (navigator.vendor ?? "").startsWith("Apple");
}
