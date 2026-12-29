/**
 * Which pictures a browser may keep. Only artwork whose address names one version of one picture: when the source has
 * another picture, Coast hands out another address, so a kept one is never out of date. A profile picture, a picture
 * without a version in its address and everything that is not a picture are fetched every time, as before.
 *
 * A browser can only be told to forget what it kept over a secure connection, so nothing is kept without one.
 * How much one keeps in all is up to whoever uses it, see `kept-pictures.ts`.
 */
export const keptArtworkSeconds = 7 * 24 * 60 * 60;
export const keptArtwork = `private, max-age=${keptArtworkSeconds}, immutable`;
/** Tells the browser to forget every response it kept from Coast. Cookies and what the page stored stay. */
export const forgetKept = '"cache"';

const account = /^\/api\/v1\/artwork\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[^/]+\/[^/]+$/;
const catalogue = /^\/api\/v1\/artwork\/(?:tmdb\/[^/]+\/[^/]+|comic-vine\/.+)$/;

/** TMDB and Comic Vine name a picture by its file, and a media server by the tag it gives each version. */
export const keepable = (path: string, search: URLSearchParams) => catalogue.test(path) || account.test(path) && !!search.get('tag');
export function keepsArtwork(request: { method: string; secure: boolean; signedIn: boolean; path: string; search: URLSearchParams }, response: { status: number; type: string | null }) {
  if (request.method !== 'GET' || !request.secure || !request.signedIn || response.status !== 200 || !response.type?.startsWith('image/')) return false;
  return keepable(request.path, request.search);
}
