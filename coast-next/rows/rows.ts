// What the rows are made of. All of it is made up: no real title, person, score or count.
import type { CardBadge } from '../../coastal';
import { from } from '../for-you/media';
import { people } from '../hub/people';

const drawn = from(0), of = (id: string) => drawn.find((one) => one.id === id)!;
/** In the order of the chart. `who` chose it, `moved` is since last week, `match` how much it is for you, `minutes` how long it takes, `has` what it shares with others. */
const facts: [id: string, who: number[], plays: number, moved: number | 'new', match: number, minutes: number, has: string[]][] = [
  ['night-ferry', [0, 1, 2, 3, 4], 31, 2, 96, 114, ['At sea', 'Slow', 'One night']],
  ['kestrel-station', [0, 1, 3, 4], 27, -1, 91, 98, ['Lonely places', 'Slow']],
  ['saltglass', [1, 2, 3, 4], 24, 'new', 88, 126, ['At sea', 'Lonely places']],
  ['parallax-motel', [0, 2, 4], 19, 0, 84, 92, ['One night', 'Lonely places']],
  ['understory', [1, 3, 4], 17, 4, 79, 141, ['Slow']],
  ['low-sun', [0, 3], 14, -2, 93, 107, ['Lonely places', 'Slow']],
  ['winterkeep', [2, 4], 12, 1, 72, 163, ['One night']],
  ['hollow-tide', [1, 4], 11, 'new', 90, 88, ['At sea', 'One night']],
  ['amber-route', [3], 8, -3, 68, 134, ['Slow']],
  ['emberline', [0], 6, 0, 64, 101, ['One night']],
];
export type Made = ReturnType<typeof of> & { place: number; who: typeof people; faces: { name: string; art?: string }[]; plays: number; moved: number | 'new'; match: number; minutes: number; has: string[] };
export const chart: Made[] = facts.map(([id, who, plays, moved, match, minutes, has], i) => ({ ...of(id), place: i + 1, who: who.map((at) => people[at]!), faces: who.map((at) => ({ name: people[at]!.name, art: people[at]!.face })), plays, moved, match, minutes, has }));
export const faceOf = ({ name, face }: (typeof people)[number]) => ({ name, art: face });
export { people };
export const lasts = (minutes: number) => `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`;
/** Since last week: up, down or new. One that stayed says nothing. */
export const movedOf = ({ moved }: Made): CardBadge[] => (moved === 'new' ? [{ id: 'moved', label: 'New' }] : moved > 0 ? [{ id: 'moved', icon: 'rising', label: `Up ${moved}` }] : moved < 0 ? [{ id: 'moved', icon: 'down', label: `Down ${-moved}` }] : []);

const art = (...ids: string[]) => ids.map((id) => of(id).tall!);
export const piles = [
  { name: 'Lighthouse Trilogy', line: '3 films', arts: art('saltglass', 'hollow-tide', 'night-ferry') },
  { name: 'Slow Trains', line: '6 films', arts: art('kestrel-station', 'low-sun', 'amber-route') },
  { name: 'Snowed In', line: '4 films', arts: art('winterkeep', 'glasshouse-nine', 'parallax-motel') },
  { name: 'Sol’s Sunday list', line: '9 titles', arts: art('emberline', 'understory', 'paper-astronomers') },
  { name: 'The Long Woods', line: '5 films', arts: art('understory', 'winterkeep', 'saltglass') },
  { name: 'Late Shift', line: '7 titles', arts: art('parallax-motel', 'night-ferry', 'emberline') },
];
export const pairs = ([['night-ferry', 'hollow-tide'], ['parallax-motel', 'emberline'], ['kestrel-station', 'low-sun'], ['understory', 'winterkeep']] as const).map(([one, two]) => {
  const all = [one, two].map((id) => chart.find((title) => title.id === id)!), long = all[0]!.minutes + all[1]!.minutes;
  return { name: `${all[0]!.name} + ${all[1]!.name}`, line: `${lasts(long)} together`, arts: all.map(({ wide }) => wide!) };
});
export const records = ([['slow-harbour', 'Slow Harbour', 'June Alder', 'emberline'], ['glass-weather', 'Glass Weather', 'The Low Tides', 'low-sun'], ['paper-lanterns', 'Paper Lanterns', 'Harbour Choir', 'paper-astronomers'], ['first-frost', 'First Frost', 'Ada Finch', 'winterkeep'], ['night-signals', 'Night Signals', 'Kestrel', 'kestrel-station']] as const).map(([id, name, line, picture]) => ({ id, name, line, arts: [of(picture).wide!] }));
export const days = ([['saltglass', 27, 'Tomorrow'], ['winterkeep', 28, 'Monday'], ['low-sun', 31, 'Thursday'], ['understory', 3, 'January'], ['emberline', 9, 'January'], ['glasshouse-nine', 14, 'January']] as const).map(([id, day, when]) => ({ ...of(id), day, when }));

/** Each view of the page. */
export const views = [{ value: 'ranked', label: 'Ranked' }, { value: 'rows', label: 'Rows' }, { value: 'titles', label: 'Titles' }, { value: 'today', label: 'Today’s' }] as const;
export type View = (typeof views)[number]['value'];
