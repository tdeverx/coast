/**
 * The address people open Coast at, as whoever runs it set it. A letter carries links, so without `ORIGIN` none is sent:
 * the address of a request comes from whoever sent the request.
 */
export function siteOrigin(): URL | null {
  const set = process.env.ORIGIN;
  if (!set) return null;
  try { return new URL(new URL(set).origin); } catch { return null; }
}
