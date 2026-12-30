// Time zones by name, for the server and the browser alike.
/** A few to pick from. Any other can be typed. */
export const zones = ['Europe/London', 'Europe/Amsterdam', 'Europe/Berlin', 'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'Asia/Tokyo', 'Australia/Sydney'];
/** The one of this browser, to start from. */
export const zoneHere = () => new Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
/** As Coast checks one: a name the browser knows, and no bare offset. */
export function isZone(name: string) {
  try { new Intl.DateTimeFormat('en', { timeZone: name }); return !!name.trim() && !/^[+-]/.test(name); } catch { return false; }
}
/** `Europe/London` as `London`. */
export const place = (zone: string) => zone.split('/').at(-1)!.replaceAll('_', ' ');
