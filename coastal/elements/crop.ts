/** The part of a video that is film, in px of the video itself. What is outside it are black bars. */
export type Part = { x: number; y: number; width: number; height: number };
type Size = { width: number; height: number };

const real = ({ width, height }: Size) => Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0;

/**
 * Where a video goes so that its film, and none of its bars, fills a room. Nothing is stretched.
 * A part that cannot be right counts as none, and then the whole video fills it.
 */
export function filled(video: Size, room: Size, part?: Part) {
  if (!real(video) || !real(room)) return;
  const fits = part && real(part) && part.x >= 0 && part.y >= 0 && part.x + part.width <= video.width && part.y + part.height <= video.height;
  const film = fits ? part : { x: 0, y: 0, ...video };
  const scale = Math.max(room.width / film.width, room.height / film.height);
  return {
    width: video.width * scale, height: video.height * scale,
    left: room.width / 2 - (film.x + film.width / 2) * scale, top: room.height / 2 - (film.y + film.height / 2) * scale,
  };
}
