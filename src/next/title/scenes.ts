// The parts of a movie, and what its page makes of them: where someone stopped, and what is still ahead. Nothing is asked from here, and nothing is a look.
import { clock } from 'coastal';
import type { Scene } from '#lib/playback/scenes.server.js';
import { sizedArtwork } from '#lib/media/artwork-sizes.js';
import type { MediaView } from '#lib/ui/types.js';
import { long, type Facts } from '../card/badges';
import { cardOf } from '../pictures';

export type { Scene };
/** Before you begin, somewhere in it, or after it. The page of a movie is another one each time. */
export type Moment = 'new' | 'halfway' | 'seen';
export const momentOf = ({ watched, left }: Pick<Facts, 'watched' | 'left'>): Moment => (watched ? 'seen' : left ? 'halfway' : 'new');

export type Row = 'friends' | 'cast' | 'media' | 'set' | 'sets' | 'about';
/** What stands under each other. First what helps you choose, then who that was again, and at last what others made of it. */
export const rowsOf: Record<Moment, Row[]> = {
  new: ['media', 'cast', 'friends', 'set', 'sets', 'about'],
  halfway: ['cast', 'friends', 'set', 'sets', 'media', 'about'],
  seen: ['friends', 'cast', 'media', 'set', 'sets', 'about'],
};

/** Which scene a second is in. */
export const sceneAt = (scenes: Scene[], at: number) => Math.max(0, scenes.findLastIndex((one) => one.at <= at));
const spoken = (seconds: number) => long(Math.max(1, Math.round(seconds / 60)));
export type Place = { id: string; name: string; line?: string; at: string; rest: string; /** For a card. */ art?: string; /** For all of the screen. */ whole?: string; /** Not seen yet, so it only has a number, and a picture too small to give anything away. */ ahead: boolean };
/** What there is to say about one second of it. `here` is how far you are. A movie whose server knows no scenes says its own name all along. */
export function placeAt(name: string, scenes: Scene[], at: number, here: number, length: number): Place {
  const which = sceneAt(scenes, at), scene = scenes[which], ahead = scene ? scene.at > here : at > here, picture = scene?.picture;
  const soft = picture && sizedArtwork(picture, 'tiny');
  return {
    id: `${which} ${ahead}`, ahead, name: scene ? (!ahead && scene.name) || `Scene ${which + 1}` : name, line: ahead ? 'Still ahead of you' : undefined,
    at: clock(at), rest: `−${clock(length - at)}`, art: ahead ? soft : picture && cardOf(picture), whole: ahead ? soft : picture,
  };
}
/** The line beside the buttons while someone looks at another place in it. */
export const lookNote = (place: Place, at: number, scenes: Scene[]) => [`${spoken(at)} in`, place.ahead ? 'still ahead of you' : scenes.length ? place.name : ''].filter(Boolean).join(', ');

/** The collections it stands in: the smallest that has more than this one, so not a shelf with half the library on it. */
export const setsOf = (id: string, collections: { id: string; title: string; items: MediaView[] }[] = []) =>
  collections.filter(({ items }) => items.length > 1 && items.some((one) => one.id === id)).sort((a, b) => a.items.length - b.items.length);
/** What comes after it there. */
export const afterOf = (id: string, items: MediaView[] = []) => items.slice(items.findIndex((one) => one.id === id) + 1);
/** Which one follows it there, counted from 0. The last one is followed by nothing, so that is itself. */
export const followingIn = (id: string, items: MediaView[]) => Math.min(items.length - 1, items.findIndex((one) => one.id === id) + 1);
