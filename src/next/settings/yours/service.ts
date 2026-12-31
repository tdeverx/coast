// How the settings of an account elsewhere read from what Coast keeps for it, and what each one saves. The names are in
// `../services.ts`. The classic interface sends whole forms and this one a setting at a time, and Coast gets the same shapes.
import type { ProjectionConfig } from '#lib/collection/projection.server.js';
import { initialTraktSync, traktPreferences, type TraktSync } from '#lib/providers/trakt/access.js';
import { displayLabel } from '#lib/ui/labels.js';
import type { Choice, Setting, Value } from '../kinds';
import { logins, type Service } from '../services';
import { fullDay, many } from '../../when';

/** What Coast keeps for one account elsewhere. */
export type Kept = Record<string, unknown>;
/** A service the server connects to, and your account there, as `GET providers` gives it. */
export type Login = {
  id: string; name: string; provider: string;
  /** The server has all it needs for it. */
  configured: boolean;
  /** Coast made this account, so it can sign in again by itself. */
  managedReconnect?: boolean;
  connection: { id: string; accountGeneration: string; username: string | null; status: string; settings: Kept } | null;
};
/** All it has to set, whichever group it is in. */
export const settingsOf = (login: Login | undefined): Setting[] => (login ? known(login.provider)?.groups.flatMap(({ settings }) => settings) ?? [] : []);
export const isOn = (login: Login | undefined) => login?.connection?.status === 'connected';

/** One of your accounts, as a line in the list. `id` is what its page is asked for by. */
export type Entry = { id: string; service: Service; login: Login };
const known = (provider: string) => logins.find(({ id }) => id === provider.replace('-', ''));
/** Your accounts in the order of the design. What only the server uses is not among them. A second server of the same kind goes by its own id. */
export function entries(providers: Login[]): Entry[] {
  const all = providers.flatMap((login) => { const service = known(login.provider); return service ? [{ service, login }] : []; });
  return logins.flatMap((service) => all.filter((one) => one.service === service).sort((one, other) => Number(isOn(other.login)) - Number(isOn(one.login))).map(({ login }, i) => ({ id: i ? login.id : service.id, service, login })));
}
/** The page someone asked for, by the kind of service or by the one server. */
export const entryOf = (all: Entry[], id: string | undefined) => all.find((one) => one.id === id) ?? all.find(({ login }) => login.id === id);

/** Whose word counts when two accounts differ: yours, Coast's, or that of an account that is connected. `now` is what is chosen, which may be gone. */
export function winners(providers: Login[], now?: string): Choice[] {
  const all: Choice[] = [{ value: 'manual', label: 'Ask you' }, { value: 'coast', label: 'Coast' }];
  for (const { login } of entries(providers)) if (isOn(login) && login.provider !== 'discord') all.push({ value: login.connection!.id, label: login.name, line: login.connection!.username ?? undefined });
  if (now && !all.some(({ value }) => value === now)) all.push({ value: now, label: 'An account that is gone', line: 'Coast asks you instead' });
  return all;
}

/** A setting of a collection on Trakt only counts once someone has seen what it changes there. */
export const inCollection = (setting: Setting) => setting.keeps[0]!.startsWith('traktCollection.');
export const collectionOf = (kept: Kept): ProjectionConfig => ({ enabled: false, source: 'collected', availableOnly: false, scope: 'dynamic', sourceIds: [], ...(kept.collectionProjection as Partial<ProjectionConfig> | undefined) });
const collectionKeys = { enabled: 'enabled', source: 'source', availableOnly: 'availableOnly', servers: 'scope' } as const;
const collectionKey = (setting: Setting) => collectionKeys[setting.keeps[0]!.slice(16) as keyof typeof collectionKeys];
export const collected = (setting: Setting, value: Value, now: ProjectionConfig): ProjectionConfig => ({ ...now, [collectionKey(setting)]: value }) as ProjectionConfig;

/** What goes where with Trakt. History that still waits for a yes is shown as asked for. */
export function syncOf(kept: Kept): TraktSync { const sync = traktPreferences(kept); if (kept.historyPending === true) sync.export.history = true; return sync; }
/** Someone asked for their history to go there, and has not seen yet what that does. */
export const waits = (provider: string, kept: Kept) => provider === 'trakt' && syncOf(kept).export.history && kept.historyApproved !== true;
type In = keyof TraktSync['import'];
type Out = keyof TraktSync['export'];
/** Its two sides, like `trakt.import.live` and `trakt.export.scrobble`. */
const sides = ({ keeps }: Setting) => ({ from: keeps.find((key) => key.startsWith('trakt.import.'))!.slice(13) as In, to: keeps.find((key) => key.startsWith('trakt.export.'))?.slice(13) as Out | undefined });

/** The ones that are on or off, where Coast keeps them, and whether they are on while nothing was ever set. */
const flags: Record<string, [field: string, first: boolean]> = {
  'jellyfin.importActivity': ['importPlayback', true], 'jellyfin.fillMissing': ['reconcileTracking', false], 'jellyfin.syncRemovals': ['syncWatchRemovals', false], 'jellyfin.live': ['liveRead', true],
  'steam.owned': ['importOwned', true], 'steam.playtime': ['importPlaytime', true], 'steam.achievements': ['importAchievements', true], 'steam.live': ['liveRead', true],
  'discord.status': ['statusOn', false], 'discord.screen': ['showScreen', true], 'discord.music': ['showMusic', true], 'discord.reading': ['showReading', true], 'discord.join': ['showJoin', true], 'discord.signIn': ['signsIn', false],
};
const flag = (kept: Kept, key: string) => { const [field, first] = flags[key]!; return first ? kept[field] !== false : kept[field] === true; };

export function read(setting: Setting, kept: Kept): Value {
  const key = setting.keeps[0]!;
  if (inCollection(setting)) return collectionOf(kept)[collectionKey(setting)] as Value;
  if (!key.startsWith('trakt.')) return flag(kept, key);
  const sync = syncOf(kept), { from, to } = sides(setting);
  if (!to) return sync.import[from]!;
  return sync.import[from] ? (sync.export[to] ? 'both' : 'in') : sync.export[to] ? 'out' : 'off';
}
/** How an account starts when it is new. */
export const start = (setting: Setting): Value => read(setting, setting.keeps[0]!.startsWith('trakt.') ? { traktSync: initialTraktSync() } : {});

export type Saved = {
  path: string; body: Record<string, unknown>;
  /** What Coast keeps then. */
  kept: Kept;
  /** Someone has to see first what it does with all they ever watched, and Coast wants to know which preview that was. */
  asks?: true;
  /** One more way in, so Coast asks who they are first. */
  proves?: true;
};
/** What a setting of a connected account sends. The settings of a collection on Trakt go through `collected`. */
export function write(setting: Setting, value: Value, kept: Kept, { id, accountGeneration }: { id: string; accountGeneration: string }): Saved {
  const key = setting.keeps[0]!, to = (action: string) => `providers/${id}/${action}`;
  if (key.startsWith('trakt.')) {
    const traktSync = synced(setting, value, kept), { sync: _, traktAccess: __, liveRead: ___, historyPending: ____, ...rest } = kept;
    return { path: to('sync'), body: { traktSync, accountGeneration }, kept: { ...rest, traktSync, ...(traktSync.export.history ? {} : { historyApproved: false }) }, ...(traktSync.export.history && kept.historyApproved !== true ? { asks: true as const } : {}) };
  }
  const [field] = flags[key]!, next = { ...kept, [field]: value };
  if (key.startsWith('discord.')) return { path: to('discord'), body: { [field]: value }, kept: next, ...(key === 'discord.signIn' && value ? { proves: true as const } : {}) };
  switch (key) {
    case 'jellyfin.importActivity': return { path: to('playback-import'), body: { enabled: value }, kept: next };
    case 'jellyfin.syncRemovals': return { path: to('watch-removals'), body: { enabled: value, accountGeneration }, kept: next };
    case 'jellyfin.fillMissing': return { path: to('reconciliation'), body: { enabled: value, accountGeneration }, kept: value ? next : { ...next, historyApproved: false }, ...(value && kept.historyApproved !== true ? { asks: true as const } : {}) };
    case 'jellyfin.live': case 'steam.live': return { path: to('live-read'), body: { enabled: value }, kept: next };
    default: return { path: to('steam-imports'), body: { importOwned: flag(next, 'steam.owned'), importPlaytime: flag(next, 'steam.playtime'), importAchievements: flag(next, 'steam.achievements') }, kept: next };
  }
}
/** All that goes to and from Trakt with one thing changed. It is always sent as a whole. */
export function synced(setting: Setting, value: Value, kept: Kept): TraktSync {
  const now = syncOf(kept), { from, to } = sides(setting);
  return { import: { ...now.import, [from]: to ? value === 'in' || value === 'both' : value }, export: to ? { ...now.export, [to]: value === 'out' || value === 'both' } : now.export };
}

/** What Coast found out before it sends all someone ever watched. */
export type Preview = { id: string; destination: string; eligible: number; existing: number; undated: number; conflicts: number; waiting: number };
export const previewed = (provider: string, { eligible, existing, undated, conflicts, waiting }: Preview) => [
  ...(provider === 'trakt' ? [`Coast looks through ${many(eligible, 'play')} from everywhere you watched.`, existing && `${many(existing, 'play is', 'plays are')} there already.`, undated && `${many(undated, 'play has', 'plays have')} no date and stay${undated === 1 ? 's' : ''} here.`, 'Turn on several plays in Trakt first, or a new watch can replace an older one.']
    : [`Coast looks through ${many(eligible, 'title')} and only fills in what Jellyfin does not know. The date of every single watch stays here.`, waiting && `${many(waiting, 'title waits until it is', 'titles wait until they are')} there.`]),
  conflicts && `${many(conflicts, 'title differs and waits', 'titles differ and wait')} for you.`, 'What you do from now on goes there by itself.',
].filter(Boolean).join(' ');

/** Titles that are only in a collection on Trakt because of the account that goes. */
export type Impact = { id: string; accounts: { removals: { title: string }[]; unresolved: string[]; uncertain: boolean }[] };
export function goes(impact?: Impact, provider?: string) {
  if (provider === 'discord') return 'Coast takes your status down and forgets the account. You can’t sign in with it any more.';
  const all = impact?.accounts.flatMap(({ removals }) => removals.map(({ title }) => title)) ?? [], unsure = impact?.accounts.some(({ uncertain, unresolved }) => uncertain || unresolved.length);
  // by hand: two titles still read at a glance
  const said = all.length > 3 ? `${all.slice(0, 2).join(', ')} and ${all.length - 2} more` : all.join(', ');
  return ['What came from it stays in Coast. Nothing new comes in or goes out.', all.length && `Your collection on Trakt has titles only because of it: ${said}. They stay there until you take them off.`, unsure && 'Coast is not sure about all of your collection on Trakt.'].filter(Boolean).join(' ');
}

/** Something Coast and a service do not agree on, as `GET conflicts` gives it. */
export type Differs = {
  id: string; mediaId: string; kind?: string; title: string; source: string; action: string; reason: string | null; positionSeconds: number | null;
  localValue?: Record<string, unknown>; remoteValue?: Record<string, unknown>; localItemCount?: number; remoteItemCount?: number;
};
function says(value: Record<string, unknown>, action: string, count?: number) {
  if (value.deleted) return 'gone';
  if ('positionSeconds' in value) { const at = Number(value.positionSeconds); return `${Math.floor(at / 60)}m ${Math.floor(at % 60)}s`; }
  if ('items' in value || count !== undefined) return `${value.name}, ${many(count ?? (Array.isArray(value.items) ? value.items.length : 0), 'title')}`;
  if (action === 'trackingStatus') return value.value ? 'paused or dropped' : 'active';
  if (action === 'rewatch') return typeof value.value === 'string' ? fullDay(value.value) : 'not again';
  return value.value === true ? 'yes' : value.value === false ? 'no' : value.value === null || value.value === undefined ? 'nothing' : String(value.value);
}
/** What it is about, and what both of them say. */
export function differs({ source, action, reason, positionSeconds, localValue, remoteValue, localItemCount, remoteItemCount }: Differs) {
  const about = displayLabel(action), on = displayLabel(source);
  if (localValue && remoteValue) return `${about}. Coast: ${says(localValue, action, localItemCount)}. ${on}: ${says(remoteValue, action, remoteItemCount)}`;
  return `${about}. ${positionSeconds !== null ? `${on}: ${Math.floor(positionSeconds / 60)}m. ` : ''}${reason ?? `${on} says something else than Coast`}`;
}
/** Where the title is, as the classic list of them leads there. */
export const placeOf = ({ mediaId, kind = '' }: Pick<Differs, 'mediaId' | 'kind'>) => (mediaId ? `/${['album', 'track', 'artist'].includes(kind) ? 'music/work' : kind === 'game' ? 'games' : 'media'}/${mediaId}` : '/lists');
