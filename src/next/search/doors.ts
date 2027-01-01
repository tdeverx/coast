// Every page and thing to do that is no place in the library and no setting by itself, so the search finds it too: what opens in the sidebar, the pages further into the settings, and all of Backstage. No looks and no asking in here, so all of it can be tested.
import type { IconName } from 'coastal';
import { kindsOf, signs } from '../card/badges';
import { hrefOf } from '../progress/views';
import { logins } from '../settings/services';
import { deeper, wayTo, yours } from '../settings/yours';

/** `path`: where it is in the settings, from the tab on, or in Backstage. `to`: a page. `run`: it opens in the sidebar. `also`: what else it answers to. */
export type Door = { id: string; name: string; note?: string; icon: IconName; also?: string; path?: string[]; to?: string; run?: () => void };

/** What whoever looks may see and do, and what the server has. */
export type Has = {
  friends: boolean; requests: boolean; reports: boolean; looks: boolean; planning: boolean; screen: boolean; admin: boolean; mix?: boolean;
  /** An admin who came in with a PIN: only the way Backstage is found, and it asks who they are. */
  locked?: boolean;
  /** A profile in someone's home, without an account of its own. */
  managed: boolean;
  /** Someone in a home may be without lists. */
  lists: boolean;
  pins: boolean;
  /** The kinds of card, by what is switched on. */
  media: Parameters<typeof kindsOf>[0];
};
/** What the sidebar and the page do. */
export type Does = Record<'activity' | 'settings' | 'friends' | 'asked' | 'asking' | 'told' | 'reports' | 'plan' | 'club' | 'mix' | 'list' | 'who' | 'leave' | 'classic' | 'backstage' | 'served', () => void> & { card: (kind: ReturnType<typeof kindsOf>[number]['id']) => void };

/** What opens in the sidebar, and the pages that are in no menu. */
export const sides = (has: Has, does: Does): Door[] => [
  { id: 'activity', name: 'Activity', icon: 'bell', also: 'notifications notes news what happened', run: does.activity },
  { id: 'settings', name: 'Settings', icon: 'settings', also: 'preferences options', run: does.settings },
  ...(has.screen ? [{ id: 'progress', name: 'Progress', icon: 'play', also: 'continue watching next up paused', to: hrefOf('all', 'continue') } satisfies Door] : []),
  ...(has.screen && has.pins ? [{ id: 'later', name: 'Later', icon: 'bookmark', also: 'watchlist kept saved', to: hrefOf('all', 'later') } satisfies Door] : []),
  ...(has.screen && has.pins ? [{ id: 'pinned', name: 'Pinned', icon: 'pin', also: 'favourites favorites liked', to: hrefOf('all', 'favourites') } satisfies Door] : []),
  ...(!has.lists ? [] : [{ id: 'lists', name: 'Lists', icon: 'list', also: 'playlist playlists ranked your', to: '/lists?view=all' } satisfies Door, { id: 'list', name: 'New list', icon: 'plus', also: 'make create playlist collection', run: does.list } satisfies Door]),
  ...(has.friends ? [{ id: 'friends', name: 'Add a friend', icon: 'friends', also: 'find people everyone friends list', run: does.friends } satisfies Door] : []),
  ...(has.friends ? [{ id: 'club', name: 'New club', icon: 'friends', also: 'clubs book movie show game group together make create start', run: does.club } satisfies Door] : []),
  ...(has.mix ? [{ id: 'own', name: 'Your mix', icon: 'antenna', also: 'channel live television tv shuffle random rewatch personal network', run: does.mix } satisfies Door] : []),
  ...(has.planning ? [{ id: 'plan', name: 'Plan a party', icon: 'party', also: 'watch together invite schedule event', run: does.plan } satisfies Door] : []),
  ...(has.requests ? [{ id: 'asked', name: 'Your requests', icon: 'ticket', also: 'asked for seerr wanted', run: does.asked } satisfies Door] : []),
  ...(has.requests && has.admin ? [{ id: 'asking', name: 'Requests', note: 'Backstage', icon: 'ticket', also: 'approve answer waiting seerr people', run: does.asking } satisfies Door] : []),
  ...(has.reports ? [{ id: 'told', name: 'Your reports', icon: 'flag', also: 'problem issue wrong broken reported', run: does.told } satisfies Door] : []),
  ...(has.looks ? [{ id: 'reports', name: 'Reports', note: 'Backstage', icon: 'flag', also: 'problem issue wrong broken fix answer', run: does.reports } satisfies Door] : []),
  { id: 'who', name: 'Who’s watching', icon: 'fullscreen', also: 'switch change account profile user home', run: does.who },
  { id: 'leave', name: 'Log out', icon: 'logout', also: 'sign out leave', run: does.leave },
  { id: 'classic', name: 'Classic Coast', icon: 'left', also: 'old interface', run: does.classic },
];

const tabOf = (group: string) => yours.find(({ groups }) => groups.some(({ id }) => id === group))!;
/** The pages further into the settings, and what is no value there, like a password. */
export function pages(has: Has, does: Pick<Does, 'card'>): Door[] {
  const at = (group: string, id: string, name: string, icon: IconName, also: string): Door => { const tab = tabOf(group); return { id, name, note: tab.label, icon, also, path: [tab.id, ...wayTo(id)] }; };
  const under = (tab: string, id: string, name: string, icon: IconName, also: string, ...path: string[]): Door => ({ id, name, note: yours.find((one) => one.id === tab)!.label, icon, also, path: [tab, ...path] });
  return [
    under('profile', 'picture', 'Your picture', 'image', 'avatar photo face', 'picture'),
    under('profile', 'name', 'Your name', 'user', 'display name nickname username bio about you'),
    ...(has.managed ? [] : [
      under('profile', 'home', 'Your home', 'friends', 'household family profiles members add child pin'),
      under('security', 'password', 'Password', 'key', 'change sign in login'), under('security', 'email', 'Email', 'mail', 'address change sign in'),
      under('security', 'second', 'Second step', 'phone', 'authenticator app two factor 2fa recovery codes'), under('security', 'passkeys', 'Passkeys', 'fingerprint', 'sign in touch face id', 'passkeys'),
      under('security', 'devices', 'Devices', 'laptop', 'signed in sessions log out everywhere', 'devices'), under('security', 'keys', 'Apps', 'layers', 'api keys tokens webhook developer', 'apps'),
    ]),
    at('theme', 'theme', 'Theme', 'layers', 'colours glass materials look dark'), under('appearance', 'blur', 'Progressive blur', 'layers', 'performance slow potato glass fade speed device', 'theme'), at('grey', 'grey', deeper.grey!, 'image', 'missing unavailable monochrome grey gray'), at('season', 'season', deeper.season!, 'snow', 'christmas halloween winter holidays weather snow rain'), at('mix', 'mix', deeper.mix!, 'sliders', 'custom effects weather rain snow'),
    ...kindsOf(has.media).map(({ id, label }): Door => ({ id: `card-${id}`, name: `Cards of ${label.toLowerCase()}`, note: tabOf('cards').label, icon: signs[id], also: 'badges labels corners', run: () => does.card(id) })),
    ...(has.managed ? [] : [{ id: 'links', name: 'Links you shared', note: tabOf('links').label, icon: 'link', also: 'sharing share', path: [tabOf('links').id] } satisfies Door]),
    under('about', 'credits', 'Credits', 'heart', 'thanks makers licences', 'credits'), under('about', 'version', 'Version', 'info', 'source licence github'), under('about', 'reset', 'Everything as it was at first', 'retry', 'reset defaults start over'),
    under('appearance', 'forget', 'Clear saved pictures', 'trash', 'cache posters storage'),
  ];
}
/** The accounts someone can have elsewhere, of what the server is connected to. */
export const accounts = (there: readonly string[]): Door[] => logins.filter(({ id }) => there.includes(id)).map(({ id, name, icon }) => ({ id: `account-${id}`, name, note: 'Your accounts', icon, also: 'connect account sync link', path: ['services', id] }));

/** What Backstage knows by name, by its address there. */
export type Known = { people: { id: string; name: string }[]; automations: { id: string; name: string; icon: IconName }[]; services: { id: string; name: string; icon: IconName; note?: string }[]; webhooks: { id: string; name: string }[] };
/** What is always in Backstage and is no line of its own there. */
export const served = (does: Pick<Does, 'backstage' | 'served'>): Door[] => [
  { id: 'backstage', name: 'Backstage', icon: 'server', also: 'admin server', run: does.backstage },
  { id: 'served', name: 'Backstage activity', icon: 'bell', also: 'server admin what happened', run: does.served },
  { id: 'watches', name: 'Who watches', note: 'Backstage', icon: 'eye', also: 'sessions streams now playing', run: does.backstage },
  { id: 'services', name: 'Connected services', note: 'Backstage', icon: 'link', also: 'jellyfin seerr tmdb integrations providers', path: ['services'] },
  { id: 'webhooks', name: 'Webhooks', note: 'Backstage', icon: 'link', also: 'discord news', path: ['messages'] },
  { id: 'tasks', name: 'Tasks', note: 'Backstage', icon: 'clock', also: 'jobs schedule scan sync', path: ['automations'] },
];
export const named = ({ people, automations, services, webhooks }: Known): Door[] => [
  ...people.map(({ id, name }): Door => ({ id: `someone-${id}`, name, note: 'Backstage, People', icon: 'user', also: 'account access', path: ['people', 'person', id] })),
  ...automations.map(({ id, name, icon }): Door => ({ id: `automation-${id}`, name, note: 'Automations', icon, also: 'automation task', path: ['automations', id] })),
  ...services.map(({ id, name, icon, note }): Door => ({ id: `service-${id}`, name, note: note ?? 'Connected services', icon, also: 'backstage server service', path: ['services', id] })),
  ...webhooks.map(({ id, name }): Door => ({ id: `webhook-${id}`, name, note: 'Webhooks', icon: 'link', also: 'webhook', path: ['services', `webhook-${id}`] })),
];
