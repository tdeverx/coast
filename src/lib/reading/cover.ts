const origin = 'https://comicvine.gamespot.com', uploads = '/a/uploads/';
const file = /^(?:[A-Za-z0-9_-]+\/)+[A-Za-z0-9_-][A-Za-z0-9_.-]*\.(?:jpe?g|png|webp)$/i;

/** Where a cover this server hands out comes from, by the part of its address after `/api/v1/artwork/comic-vine/`. */
export const comicCoverSource = (path: string): string | undefined => (path.length <= 1000 && file.test(path) ? `${origin}${uploads}${path}` : undefined);
/**
 * Comic Vine lets no page read its pictures, and glass has to. So its covers are shown through this server, and every
 * other address stays as it is. What is stored stays the address at Comic Vine.
 */
export function comicCoverUrl<T extends string | null | undefined>(url: T): T | string {
  const start = `${origin}${uploads}`, path = url?.startsWith(start) ? url.slice(start.length) : undefined;
  return path && comicCoverSource(path) ? `/api/v1/artwork/comic-vine/${path}` : url;
}
