import type { ComponentProps } from 'svelte';
import type { Switcher } from '../../coastal';
import type { Group, Setting, Value } from './kinds';
import { jellyfin } from './jellyfin';
import { server } from './server';
import { connected, logins } from './services';
import { sorted, yours } from './yours';

/**
 * Every setting there is. Everything that shows one takes it from here, like the settings page, the sidebar and the
 * search bar, so it has the same name, icon and choices everywhere. `keeps` says which of Coast's preferences it is.
 */
export type { Group, Setting } from './kinds';
export { server, sorted, yours };

/** The few that are worth changing on the way to something else, under the name of the tab the rest is in. */
export const groups = yours.map(({ label, groups }) => ({ name: label, settings: groups.flatMap(({ settings }) => settings).filter(({ near }) => near) })).filter(({ settings }) => settings.length);

export type Found = Setting & {
  /** The tab it is in, and how to get there. */
  in: string; path: string[];
};
const places = (side: string, tabs: typeof yours): Found[] => tabs.flatMap((tab) => tab.groups.flatMap((group) => group.settings.map((setting) => ({ ...setting, in: tab.label, path: [side, tab.id, ...(group.id.startsWith('mix-') ? ['mix'] : [])] }))));
const ofServices = (side: string, services: typeof logins): Found[] => services.flatMap(({ id, name, groups }) => groups.flatMap(({ settings }) => settings.map((setting) => ({ ...setting, in: name, path: [side, 'services', id] }))));
export const all: Found[] = [...places('you', yours), ...ofServices('you', logins), ...places('server', server), ...ofServices('server', connected)];

const named = new Map<string, Group>([...[...yours, ...server, ...logins, ...connected].flatMap(({ groups }) => groups), ...jellyfin].map((group) => [group.id, group]));
export const group = (id: string) => named.get(id)!;

/** Open: friends can join whatever you are watching, without an invite. */
export const statuses = [
  { value: 'open', label: 'Open', tone: 'info' },
  { value: 'online', label: 'Online', tone: 'success' }, { value: 'away', label: 'Away', tone: 'warning' },
  { value: 'busy', label: 'Busy', tone: 'danger' }, { value: 'invisible', label: 'Invisible' },
] satisfies ComponentProps<typeof Switcher>['statuses'];

const starts = Object.fromEntries(all.map(({ id, start }) => [id, start]));
const same = (one: Value, other: Value) => (Array.isArray(one) && Array.isArray(other) ? [...one].sort().join() === [...other].sort().join() : one === other);
/** What a list of settings is set to. */
export class Values {
  now = $state<Record<string, Value>>({});
  constructor(readonly known: Setting[]) { this.now = Object.fromEntries(known.map(({ id, start }) => [id, start])); }
  of = (settings: Setting[], managed: boolean) => settings.filter((setting) => !(managed && setting.own));
  off = ({ needs }: Setting): boolean => { const other = needs && this.known.find(({ id }) => id === needs); return !!other && (!this.now[other.id] || this.off(other)); };
  changed = ({ id, start }: Setting) => !same(this.now[id], start);
}
export const jellyfinOf = () => new Values(jellyfin.flatMap(({ settings }) => settings));
/** What everything is set to. Kept for as long as the page is open. */
export class Settings extends Values {
  /** How you are, one of `statuses`. The hub and the search both set it. */
  status = $state('online');
  /** What was set before everything went back to how it started. */
  before = $state.raw<Record<string, Value>>();
  /** The groups in the sidebar that have something in them for whoever is in use. */
  for = (managed: boolean) => groups.map((group) => ({ ...group, settings: this.of(group.settings, managed) })).filter((group) => group.settings.length);
  constructor() { super(all); }
  /** Everything someone set for themselves, back to how it started. Doing it again brings it all back. */
  over = () => {
    if (this.before) { this.now = { ...this.now, ...this.before }; this.before = undefined; return; }
    const mine = all.filter(({ path }) => path[0] === 'you').map(({ id }) => id);
    this.before = Object.fromEntries(mine.map((id) => [id, this.now[id]]));
    this.now = { ...this.now, ...Object.fromEntries(mine.map((id) => [id, starts[id]])) };
  };
}
