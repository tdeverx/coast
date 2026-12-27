type Size = { width: number; height: number };
/** The part of a video that is film, in px of the video itself. What is outside it are black bars. `of`: how large the video is in those px, for one that was measured at another size or in shares of 1. */
export type Part = { x: number; y: number; width: number; height: number; of?: Size };

const real = ({ width, height }: Size) => Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0;

/**
 * Where a video goes so that its film, and none of its bars, fills a room. Nothing is stretched.
 * A part that cannot be right counts as none, and then the whole video fills it.
 */
export function filled(video: Size, room: Size, measured?: Part) {
  if (!real(video) || !real(room)) return;
  const { of } = measured ?? {}, across = of ? video.width / of.width : 1, down = of ? video.height / of.height : 1;
  const part = measured && { x: measured.x * across, y: measured.y * down, width: measured.width * across, height: measured.height * down };
  const fits = part && real(part) && part.x >= 0 && part.y >= 0 && part.x + part.width <= video.width && part.y + part.height <= video.height;
  const film = fits ? part : { x: 0, y: 0, ...video };
  const scale = Math.max(room.width / film.width, room.height / film.height);
  return {
    width: video.width * scale, height: video.height * scale,
    left: room.width / 2 - (film.x + film.width / 2) * scale, top: room.height / 2 - (film.y + film.height / 2) * scale,
  };
}
