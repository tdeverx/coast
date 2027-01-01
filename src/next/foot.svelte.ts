import type { Snippet } from 'svelte';
import { Hands, type Going, type Held } from 'coastal';
import type { Ending } from './title/ends';
/** Hears whether there is room for it. */
export type Foot = Snippet<[shown: boolean]>;
/** What a page has at the foot of the screen, over everything on it. The shell stands it there, and it goes with its page. */
export const foot = $state<{ is?: Foot }>({ is: undefined });
export const useFoot = (is: () => Foot | undefined) => { $effect(() => { const mine = is(); foot.is = mine; return () => { if (foot.is === mine) foot.is = undefined; }; }); };

/** What a page goes along, for the one bar at the foot: the same that holds the controls of what plays, and the chat. */
export type Along = Omit<Held, 'hands' | 'onstop' | 'playing'> & { playing: Going; /** What someone can go on with to its end, for a button that says when that is. */ ends?: Ending[]; /** Whether what plays is what the page is about, or one of what it goes along. */ holds?: (id: string) => boolean };
/** The last one counts: a card over a page has its own for as long as it is there, and the page has it again after. */
let all: (() => Along | undefined)[] = [], last = $state.raw<() => Along | undefined>();
/** Kept apart from what is read: an effect that is over still sees what was there before the next one came. */
const put = (now: typeof all) => { all = now; last = now.at(-1); };
const hands = new Hands();
export const along = { hands, get is(): Held & Pick<Along, 'ends' | 'holds'> | undefined { const now = last?.(); return now && { ...now, hands, onstop: () => {} }; } };
/** Another page is there, so what the one before has at the foot goes, though that one is still in sight for a moment. */
export const clearFoot = () => { foot.is = undefined; put([]); };
/** `on`: whether it counts right now, for one of several cards. */
export const useAlong = (mine: () => Along | undefined, on: () => boolean = () => true) => { $effect(() => { if (!on()) return; put([...all, mine]); return () => put(all.filter((one) => one !== mine)); }); };
