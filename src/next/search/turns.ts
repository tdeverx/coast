import type { Turned } from 'coastal';
import { pathOf, type Step } from './found';

type Thing = { key: string; ways: readonly { value: string }[]; way: string; home?: boolean };
/** Which page an address is, so another one turns and what is only sorted or filtered does not. */
export const pageOf = (href: string, thing: Thing | undefined, place: string | undefined) => (thing ? `${thing.key} ${thing.way}` : place ?? pathOf(href));
/**
 * How the next page comes. The other way to see the same comes in from the side it stands on in the switch. Home, and the page someone came from,
 * lie under this one, which goes away to where it came from (`came`). Everything else comes up over it.
 */
export function turnOf({ was, now, to, trail, came }: { was?: Thing; now?: Thing; to: string; trail: readonly Step[]; came: Turned['side'] }): Turned {
  if (was && now && was.key === now.key) {
    const at = (thing: Thing) => now.ways.findIndex(({ value }) => value === thing.way);
    return { back: false, side: at(now) < at(was) ? 'left' : 'right' };
  }
  const last = trail.at(-1), mine = !!last && pathOf(last.href) === pathOf(to);
  if (now?.home || mine) return { back: true, side: came, ...(mine && last.top && { down: last.top }) };
  return { back: false, side: 'down' };
}
