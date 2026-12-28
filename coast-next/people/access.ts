// What someone can do in Coast, and why. One order for every answer: the group, an exception for one person, an automation for a while,
// low standing, the home they are in, and the server last. Pure, so it can be tested.
import type { IconName } from '../../coastal';

export type Value = string | string[];
/** From the least to the most. What a server or a home allows at most is found by that order. */
type Choice = { value: string; label: string };
export type Right = { id: string; label: string; icon: IconName; section: string; options: Choice[]; several?: { all: string; empty: string } };

const list = (...labels: string[]): Choice[] => labels.map((label) => ({ value: label, label }));
const onOff: Choice[] = [{ value: 'off', label: 'Off' }, { value: 'on', label: 'On' }];
// Making their own is not offered yet (Taylor, 25 December: "not yet"). `may` in automations.svelte.ts still knows `make`, for when it is.
const makes: Choice[] = [{ value: 'off', label: 'Off' }, { value: 'use', label: 'Turn on' }];
export const rights: Right[] = [
  { id: 'screen', label: 'Movies and shows', icon: 'film', section: 'In Coast', options: onOff },
  { id: 'music', label: 'Music', icon: 'headphones', section: 'In Coast', options: onOff },
  { id: 'games', label: 'Games', icon: 'gamepad', section: 'In Coast', options: onOff },
  { id: 'reading', label: 'Books & comics', icon: 'book', section: 'In Coast', options: onOff },
  { id: 'parties', label: 'Parties', icon: 'party', section: 'In Coast', options: onOff },
  { id: 'links', label: 'Sharing links', icon: 'share', section: 'In Coast', options: onOff },
  { id: 'libraries', label: 'Libraries', icon: 'library', section: 'Libraries', options: list('Films', 'Series', 'Documentaries', 'Kids'), several: { all: 'All', empty: 'None' } },
  { id: 'age', label: 'Age limit', icon: 'shield', section: 'Libraries', options: list('6', '12', '16', 'None') },
  { id: 'bitrate', label: 'Highest quality', icon: 'hd', section: 'Quality', options: list('8 Mbps', '20 Mbps', '40 Mbps', '80 Mbps') },
  { id: 'convert', label: 'Converting', icon: 'refresh', section: 'Quality', options: onOff },
  { id: 'requests', label: 'Requests a week', icon: 'ticket', section: 'Requests', options: list('None', '1', '2', '5', '10', 'No limit') },
  { id: 'approval', label: 'Approval', icon: 'check', section: 'Requests', options: [{ value: 'admin', label: 'By an admin' }, { value: 'itself', label: 'Automatic' }] },
  { id: 'invites', label: 'Invites', icon: 'mail', section: 'People', options: list('None', '1', '3', '10') },
  { id: 'profiles', label: 'Home profiles', icon: 'home', section: 'People', options: list('None', '2', '5') },
  { id: 'auto-lists', label: 'Lists', icon: 'list', section: 'Automations', options: makes },
  { id: 'auto-notes', label: 'Notes to themselves', icon: 'bell', section: 'Automations', options: makes },
  { id: 'auto-requests', label: 'Their requests', icon: 'ticket', section: 'Automations', options: makes },
];
export const sections = [...new Set(rights.map(({ section }) => section))];
export const rightOf = (id: string) => rights.find((right) => right.id === id)!;

export type Rights = Record<string, Value>;
/** Something else for one person. Without `until` it stays. `by` is the automation that did it. */
export type Exception = { value: Value; until?: string; by?: string };
export type Limits = Partial<Rights>;
export type Why = 'group' | 'exception' | 'automation' | 'standing' | 'home' | 'server';
export type Answer = { value: Value; why: Why; until?: string; by?: string };

const same = (one: Value, other: Value) => JSON.stringify(one) === JSON.stringify(other);
const rank = (right: Right, value: string) => right.options.findIndex((option) => option.value === value);
/** No more than what is allowed. */
export function capped(right: Right, value: Value, most?: Value): Value {
  if (most === undefined) return value;
  if (Array.isArray(value)) return value.filter((one) => most.includes(one));
  return rank(right, value) > rank(right, most as string) ? most : value;
}

export function answer(right: Right, from: { group: Rights; exception?: Exception; automation?: Exception; standing?: Limits; home?: Limits; server?: Limits }): Answer {
  const { id } = right;
  let now: Answer = { value: from.group[id], why: 'group' };
  if (from.exception) now = { ...from.exception, why: 'exception' };
  if (from.automation) now = { ...from.automation, why: 'automation' };
  for (const why of ['standing', 'home', 'server'] as const) {
    const value = capped(right, now.value, from[why]?.[id]);
    if (!same(value, now.value)) now = { value, why };
  }
  return now;
}

export function says(right: Right, value: Value): string {
  const label = (one: string) => right.options.find((option) => option.value === one)?.label ?? one;
  if (!Array.isArray(value)) return label(value);
  return !value.length ? right.several!.empty : value.length === right.options.length ? right.several!.all : value.map(label).join(', ');
}
/** Nothing of it is there for them. */
export const none = (value: Value) => value.length === 0 || value === 'off' || value === 'None';

/** What an admin gets to, each hidden, to look at, or to change. */
export type Level = 'hidden' | 'view' | 'change';
export const levels: { value: Level; label: string }[] = [{ value: 'hidden', label: 'Hidden' }, { value: 'view', label: 'View' }, { value: 'change', label: 'Change' }];
export const areas: { id: string; label: string; icon: IconName }[] = [
  { id: 'people', label: 'People', icon: 'friends' }, { id: 'requests', label: 'Requests', icon: 'ticket' },
  { id: 'automations', label: 'Automations', icon: 'sparkle' }, { id: 'services', label: 'Services', icon: 'link' }, { id: 'server', label: 'Server', icon: 'server' },
];
export type Areas = Record<string, Level>;
export const newAdmin = (): Areas => ({ people: 'change', requests: 'change', automations: 'view', services: 'view', server: 'view' });

export type Role = 'owner' | 'admin' | 'member';
/** How far someone gets into an area. The owner gets everywhere. */
export const levelOf = (who: { role: Role; areas: Areas }, area: string): Level => (who.role === 'owner' ? 'change' : who.role === 'admin' ? who.areas[area] : 'hidden');
type Someone = { id: string; role: Role; areas: Areas };
/** Whether `who` may change `whom`. Only the owner changes an admin, and nobody changes the owner or their own access as an admin. */
export const mayChange = (who: Someone, whom: Someone) => who.role === 'owner' || (who.role === 'admin' && who.areas.people === 'change' && whom.role === 'member');
/** Whether `who` may make a member an admin. The owner's alone, until the owner lets the admins: then every admin who changes people may. Only the owner says so. */
export const mayMakeAdmin = (who: Someone, admins: boolean) => who.role === 'owner' || (admins && who.role === 'admin' && who.areas.people === 'change');
/** A group with an admin in it is the owner's to change, or an admin could give themselves more by way of it. */
export const mayChangeGroup = (who: Someone, inside: Someone[]) => who.role === 'owner' || (who.role === 'admin' && who.areas.people === 'change' && inside.every((whom) => mayChange(who, whom)));
