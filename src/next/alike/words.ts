// What the comparison with a friend says: how far apart your stars are, and who likes a theme more. No looks in here.
import type { Alike, Both, Either } from '#lib/profile/alike.js';

export const alikePath = (username: string) => `/profile/${encodeURIComponent(username)}?view=alike`;
/** At most one digit behind the point, and none where it says nothing. */
export const short = (n: number) => String(Math.round(n * 10) / 10);
const stars = (n: number) => `${short(n)} ${n === 1 ? 'star' : 'stars'}`;

/** What a place on the line is called. `first` is the title that stands large there. */
export function nameOf(apart: number, { you, them }: Pick<Both, 'you' | 'them'>, friend: string) {
  if (apart >= 3.5) return 'Worlds apart';
  if (apart >= 3) return you > them ? `You would defend it. ${friend} would not` : `${friend} would defend it. You would not`;
  if (apart >= 2.5) return 'One of you is wrong';
  if (apart >= 2) return 'Worth a long evening';
  if (apart >= 1) return 'Close enough to argue';
  return apart > 0 ? 'Half a star between you' : 'Exactly the same';
}
/** Under each of the others there. */
export const bothGave = ({ you, them }: Pick<Both, 'you' | 'them'>, friend: string) => (you === them ? `Both ${short(you)}` : `You ${short(you)}, ${friend} ${short(them)}`);
/** The stars stand in what someone says, since the picture can be any colour. */
export const saidOf = (gave: number, words?: string) => [stars(gave), words].filter(Boolean).join('. ');
/** What is new to someone is only known from the stars they gave, so that is all it says. */
export const eitherGave = ({ you, them }: Pick<Either, 'you' | 'them'>, friend: string) =>
  you === null ? `${friend} ${short(them!)}` : them === null ? `You ${short(you)}` : bothGave({ you, them }, friend);

type Theme = Pick<Alike['themes'][number], 'you' | 'them'>;
/** by hand: less than this between two means is no lean at all */
const EVEN = 0.25;
export const leanOf = ({ you, them }: Theme) => them - you;
export const sideOf = (theme: Theme, friend: string) => (Math.abs(leanOf(theme)) < EVEN ? 'Both of you' : leanOf(theme) > 0 ? `More ${friend}` : 'More you');
export const meansOf = (theme: Theme, friend: string) => `${sideOf(theme, friend)}. You give it ${short(theme.you)}, ${friend} ${short(theme.them)}`;
/** How far each is pulled, from -1 to 1. The farthest goes all the way, but only once it is a whole star. */
export const pullsOf = <T extends Theme>(themes: T[]) => { const most = Math.max(1, ...themes.map((one) => Math.abs(leanOf(one)))); return themes.map((one) => ({ ...one, lean: leanOf(one) / most })); };
