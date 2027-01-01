/**
 * Every setting there is. Everything that shows one takes it from here, like the settings pages, the sidebar and the
 * search bar, so it has the same name, icon and choices everywhere. `keeps` says which of Coast's preferences it is.
 */
import type { Group, Setting } from './kinds';
import { jellyfin } from './jellyfin';
import { server } from './installation';
import { connected, logins } from './services';
import { deeper, deeperOf, parts, wayTo, yours } from './yours';

export type { Choice, Group, Setting, Tab, Value } from './kinds';
export { jellyfin, parts, server, yours };

export type Found = Setting & {
  /** What it stands under, and how to get there. */
  in: string; path: string[];
};
const places = (tabs: typeof yours): Found[] => tabs.flatMap((tab) => tab.groups.flatMap((group) => { const page = deeperOf(group.id); return group.settings.map((setting) => ({ ...setting, in: page ? deeper[page]! : tab.label, path: ['you', tab.id, ...(page ? wayTo(page) : [])] })); }));
const ofServices = (side: string, services: typeof logins): Found[] => services.flatMap(({ id, name, groups }) => groups.flatMap(({ settings }) => settings.map((setting) => ({ ...setting, in: name, path: [side, 'services', id] }))));
export const all: Found[] = [...places(yours), ...ofServices('you', logins), ...server.flatMap((tab) => tab.groups.flatMap((group) => group.settings.map((setting) => ({ ...setting, in: group.name, path: ['server', tab.id, group.id] })))), ...ofServices('server', connected)];

const named = new Map<string, Group>([...[...yours, ...server, ...logins, ...connected].flatMap(({ groups }) => groups), ...jellyfin].map((group) => [group.id, group]));
export const group = (id: string) => named.get(id)!;
