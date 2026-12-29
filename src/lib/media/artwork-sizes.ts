/**
 * The sizes Coast makes of its own copy of a picture. A page asks for the small ones first and for the whole picture
 * only where it is shown large. Every card is as high as another whatever its shape, so a size is a height.
 */
export const artworkSizes = {
  /** What stands there until the real one is in: a few hundred bytes, drawn soft because it is stretched. */
  tiny: { height: 32, quality: 85 },
  /** A card, sharp on a screen that draws two pixels for each one. */
  card: { height: 540, quality: 80 },
} as const;
export type ArtworkSize = keyof typeof artworkSizes;
export const artworkSize = (value: string | null): ArtworkSize | undefined => (value && Object.hasOwn(artworkSizes, value) ? value as ArtworkSize : undefined);

/** Only what Coast hands out itself has sizes. A logo keeps its clear edges and a picture from elsewhere its own address. */
const own = /^\/api\/v1\/artwork\/(?:tmdb\/[^/?]+\/[^/?]+|comic-vine\/[^?]+|(?:fallback\/)?[0-9a-f-]{36}\/(?:[^/?]+\/)?(?:primary|backdrop|thumb|banner|screenshot|chapter|menu))(?:\?|$)/;
export function sizedArtwork(url: string, size: ArtworkSize): string | undefined {
  if (!own.test(url) || /[?&](?:variant|size)=/.test(url)) return;
  return `${url}${url.includes('?') ? '&' : '?'}size=${size}`;
}
