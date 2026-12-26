/**
 * Every setting there is. Everything that shows one takes it from here, like the settings pages, the sidebar and the
 * search bar, so it has the same name, icon and choices everywhere. `keeps` says which of Coast's preferences it is.
 */
import type { Group, Setting } from './kinds';
import { jellyfin } from './jellyfin';
import { server } from './installation';
import { connected, logins } from './services';
import { yours } from './yours';

export type { Choice, Group, Setting, Tab, Value } from './kinds';
export { jellyfin, server, yours };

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
