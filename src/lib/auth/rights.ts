// What a person can do in Coast, right by right, on top of what Coast already stores: an account's access (the same shape an
// invite preset has, which is what a group is) and its feature permissions. Pure, so the server and both interfaces agree.
import type { Feature, FeaturePermissions } from '#lib/features.js';
import type { InviteDefaults } from './invites';
import { jellyfinHasFamilyLimits } from './jellyfin-preset';
// Everything else Jellyfin can hold someone to stands in one list, which the settings pages draw too.
import { jellyfin as settings, kept, placeOf, shown, startOfMade } from '../../next/settings/jellyfin';
import type { Setting } from '../../next/settings/kinds';

/** Everything a group says, or one person has. */
export type Sheet = { defaults: InviteDefaults; features: FeaturePermissions };
export type Window = { DayOfWeek: string; StartHour: number; EndHour: number };
export type Hours = { windows: Window[]; zone?: string };
/** `null` for a feature is "as everyone": the group leaves it alone. */
export type RightValue = boolean | null | number | string | string[] | Hours;
export type Right = {
  id: string; label: string; section: 'In Coast' | 'Libraries' | 'Quality' | 'Hours' | 'Jellyfin';
  kind: 'feature' | 'libraries' | 'age' | 'bitrate' | 'switch' | 'hours' | 'setting';
  /** The line in the list of Jellyfin's own settings, and the group it stands in there. */
  setting?: Setting; group?: { id: string; name: string };
  /** What it says along with itself. Whoever says this one says those too. */
  along?: string[];
  /** Whether these defaults say anything about it, or leave it as it is without a word. Only of what Jellyfin keeps. */
  said?(defaults: InviteDefaults): boolean;
  /** Only for an account on Jellyfin that Coast made, because Jellyfin is where it is kept. */
  managed?: true;
  /** What else has to be on for it to do anything. */
  needs?: string;
  read(sheet: Sheet): RightValue;
  write(sheet: Sheet, value: RightValue): Sheet;
};

const deniable = ['sharing', 'social', 'requests', 'parties'] as const;
type Deniable = (typeof deniable)[number];
const feature = <K extends Feature>(key: K, label: string, needs?: string): Right & { id: K } => ({
  id: key, label, needs, section: 'In Coast', kind: 'feature',
  read: ({ defaults, features }) => (deniable.includes(key as Deniable) && defaults.access[key as Deniable] === false ? false : features[key] ?? null),
  write(sheet, value) {
    const access = { ...sheet.defaults.access }, features = { ...sheet.features }, defaults = { ...sheet.defaults, access };
    if (value === null) delete features[key]; else features[key] = value === true;
    // What an account is refused outright wins over a permission, so turning something on lifts that too.
    if (value !== false && deniable.includes(key as Deniable)) delete access[key as Deniable];
    if (key === 'sharing') { if (value === true) defaults.sharingGrant = true; else delete defaults.sharingGrant; }
    return { defaults, features };
  },
});
const jellyfin = (sheet: Sheet, change: (settings: InviteDefaults['jellyfin'], defaults: InviteDefaults) => void): Sheet => {
  const defaults = { ...sheet.defaults, jellyfin: { ...sheet.defaults.jellyfin } };
  change(defaults.jellyfin, defaults);
  return { defaults, features: sheet.features };
};
const megabit = 1_000_000;

export const featureRights = [
  feature('screen', 'Movies and shows'), feature('music', 'Music'), feature('book', 'Books'), feature('comic', 'Comics'), feature('game', 'Games'),
  feature('playback', 'Playing'), feature('reader', 'Reader'), feature('social', 'Friends'), feature('presence', 'Online status', 'Needs Friends'), feature('parties', 'Parties', 'Needs Friends'),
  feature('planning', 'Planning and Upcoming'), feature('sharing', 'Sharing links', 'Needs Playing'), feature('requests', 'Requests'), feature('personalisation', 'Recommendations'), feature('cardTasteScores', 'Matches on cards', 'Needs Recommendations'),
  feature('homeProfiles', 'Home profiles'), feature('api', 'Keys for apps'),
] as const;
export type GroupFeature = typeof featureRights[number]['id'];
/** What the server itself gives everyone, which “As the server” means. */
export type ServerFeatures = Record<GroupFeature, boolean>;
export type AdminFeatures = Partial<Record<GroupFeature, boolean>>;

// Converting a picture is what “Converting” says, on the page itself.
const inJellyfin: Right[] = settings.flatMap(({ id, name, settings }) => settings.filter(({ id }) => id !== 'EnableVideoPlaybackTranscoding').map((setting): Right => {
  const { part, name: key } = placeOf(setting), of = (defaults: InviteDefaults) => (defaults[part] as Record<string, unknown> | undefined)?.[key];
  return {
    id: setting.id, label: setting.label, section: 'Jellyfin', kind: 'setting', managed: true, setting, group: { id, name },
    said: (defaults) => of(defaults) !== undefined,
    read: ({ defaults }) => shown(setting, of(defaults)) ?? startOfMade(setting),
    write: (sheet, value) => {
      const now = kept(setting, value as Exclude<RightValue, null | Hours>), { [key]: _, ...rest } = (sheet.defaults[part] ?? {}) as Record<string, unknown>;
      return { ...sheet, defaults: { ...sheet.defaults, [part]: now === undefined ? rest : { ...rest, [key]: now } } };
    },
  };
}));

export const rights: Right[] = [
  ...featureRights,
  {
    id: 'libraries', label: 'Libraries', section: 'Libraries', kind: 'libraries', managed: true, said: () => true,
    read: ({ defaults }) => (defaults.jellyfin.EnableAllFolders ? 'all' : defaults.folders),
    write: (sheet, value) => jellyfin(sheet, (settings, defaults) => {
      if (value === 'all') { settings.EnableAllFolders = true; defaults.folders = []; }
      else { delete settings.EnableAllFolders; defaults.folders = value as string[]; }
    }),
  },
  {
    id: 'age', label: 'Age limit', section: 'Libraries', kind: 'age', managed: true, said: ({ jellyfin }) => jellyfin.MaxParentalRating != null,
    read: ({ defaults }) => defaults.jellyfin.MaxParentalRating ?? null,
    write: (sheet, value) => jellyfin(sheet, (settings) => { if (value === null) delete settings.MaxParentalRating; else settings.MaxParentalRating = value as number; }),
  },
  {
    id: 'bitrate', label: 'Highest quality', section: 'Quality', kind: 'bitrate', managed: true, said: ({ jellyfin }) => !!jellyfin.RemoteClientBitrateLimit,
    // Jellyfin counts in bits a second, and 0 is no limit.
    read: ({ defaults }) => (defaults.jellyfin.RemoteClientBitrateLimit ? defaults.jellyfin.RemoteClientBitrateLimit / megabit : null),
    write: (sheet, value) => jellyfin(sheet, (settings) => { if (value === null) delete settings.RemoteClientBitrateLimit; else settings.RemoteClientBitrateLimit = Math.round((value as number) * megabit); }),
  },
  {
    id: 'convert', label: 'Converting', section: 'Quality', kind: 'switch', managed: true, along: ['EnableAudioPlaybackTranscoding'], said: ({ jellyfin }) => jellyfin.EnableVideoPlaybackTranscoding !== undefined,
    read: ({ defaults }) => defaults.jellyfin.EnableVideoPlaybackTranscoding !== false,
    write: (sheet, value) => jellyfin(sheet, (settings) => { settings.EnableVideoPlaybackTranscoding = value === true; settings.EnableAudioPlaybackTranscoding = value === true; }),
  },
  {
    id: 'hours', label: 'Hours', section: 'Hours', kind: 'hours', managed: true, said: ({ jellyfin }) => !!jellyfin.AccessSchedules?.length,
    read: ({ defaults }) => ({ windows: defaults.jellyfin.AccessSchedules ?? [], zone: defaults.jellyfinTimeZone }),
    write: (sheet, value) => jellyfin(sheet, (settings, defaults) => {
      const { windows, zone } = value as Hours;
      if (windows.length) { settings.AccessSchedules = windows as NonNullable<typeof settings.AccessSchedules>; defaults.jellyfinTimeZone = zone; }
      else { delete settings.AccessSchedules; delete defaults.jellyfinTimeZone; }
    }),
  },
  ...inJellyfin,
];
/** What Jellyfin keeps of an account Coast made in it. */
export const managedRights = rights.filter(({ managed }) => managed);
export const rightOf = (id: string) => rights.find((right) => right.id === id);
export const sections = [...new Set(rights.map(({ section }) => section))];

export const sameValue = (one: RightValue, other: RightValue) => JSON.stringify(one) === JSON.stringify(other);
const order = new Map(rights.map(({ id }, i) => [id, i]));
/** A sheet with something else laid over it, right by right, in the order they stand in: one that says another along comes before it. Rights nobody knows any more are left out. */
export function laid(sheet: Sheet, over: { right: string; value: RightValue }[]): Sheet {
  return [...over].sort((one, other) => (order.get(one.right) ?? 0) - (order.get(other.right) ?? 0)).reduce((now, { right, value }) => rightOf(right)?.write(now, value) ?? now, sheet);
}
/** Where two sheets say something else. `managed` false leaves out what only Jellyfin can keep. */
export function differences(from: Sheet, to: Sheet, managed = true): { right: string; from: RightValue; to: RightValue }[] {
  return rights.filter((right) => managed || !right.managed).flatMap((right) => {
    const before = right.read(from), after = right.read(to);
    // A feature the group leaves to the server counts too: whoever had it as their own loses that.
    return sameValue(before, after) ? [] : [{ right: right.id, from: before, to: after }];
  });
}
/** An invite or a group can also give sharing with a grant of its own, which counts as turned on. */
const granted = (sheet: Sheet): Sheet => (sheet.defaults.sharingGrant ? { ...sheet, features: { ...sheet.features, sharing: true } } : sheet);
/** An invite as a whole sheet: what it leaves open is as the group says it. Without a grant its group has, it leaves sharing to the server. */
function invited(group: Sheet, defaults: InviteDefaults): Sheet {
  const { sharing, ...rest } = group.features;
  return granted({ defaults, features: group.defaults.sharingGrant || sharing === undefined ? rest : { ...rest, sharing } });
}
/** The rights an invite says something else about than its group does while it is made. */
export const ownRights = (group: InviteDefaults, invite: InviteDefaults) => { const now = { defaults: group, features: {} }; return differences(granted(now), invited(now, invite)).map(({ right }) => right); };
/** What someone gets who joins by an invite: their group as it is by now, and over it what was changed for that invite alone. `own` names
 * those rights, and they stay theirs when the group has come to say the same. An invite that never said so counts everything it says else than the group.
 * What only Jellyfin can keep counts once Coast made that account. */
export function joining(group: Sheet, invite: InviteDefaults, own: string[] | null, managed = false): { sheet: Sheet; own: { right: string; value: RightValue }[] } {
  const now = granted(group), theirs = invited(group, invite), other = new Set(differences(now, theirs, managed).map(({ right }) => right));
  // A feature the invite only left open has nothing of its own to keep once the group says the same.
  const said = (right: Right) => right.kind !== 'feature' || right.read(granted({ defaults: invite, features: {} })) !== null;
  const mine = rights.filter((right) => (own ? own.includes(right.id) && (managed || !right.managed) && (other.has(right.id) || said(right)) : other.has(right.id)))
    .map((right) => ({ right: right.id, value: right.read(theirs) }));
  return { sheet: laid(group, mine), own: mine };
}

// Everyone is the group everyone is in: what it says counts wherever a group leaves something open. What a group leaves open stands
// in its own defaults as well, filled in, so invites and everything else that reads a group need not know about any of this.
/** What Everyone says of what Jellyfin keeps, by right. What it doesn't say is as an account is when Coast makes it. */
export type Base = Record<string, RightValue>;
export const baseSheet = (base: Base): Sheet => laid({ defaults: { account: 'managed', folders: [], jellyfin: { EnableAllFolders: true }, access: {}, preferences: {}, membershipDays: null }, features: {} }, Object.entries(base).map(([right, value]) => ({ right, value })));
/** What a group leaves to Everyone. One from before it could say so leaves open what it never said, as long as that comes to the same. */
export const openOf = (sheet: Sheet, open: string[] | null | undefined, base: Sheet): string[] => managedRights
  .filter((right) => (open ? open.includes(right.id) : !right.said!(sheet.defaults) && sameValue(right.read(sheet), right.read(base)))).map(({ id }) => id);
/** A sheet that reads as these values. Only what differs is written, and all of it is looked at, because one can say another along. */
const reading = (sheet: Sheet, values: { right: Right; value: RightValue }[]) => values.reduce((now, { right, value }) => (sameValue(right.read(now), value) ? now : right.write(now, value)), sheet);
/** The group with what it leaves open filled in as Everyone says it. */
export const filled = (sheet: Sheet, open: string[], base: Sheet): Sheet => (sheet.defaults.account === 'coast' ? sheet
  : released(sheet, reading(sheet, managedRights.map((right) => ({ right, value: right.read(open.includes(right.id) ? base : sheet) })))));
/** Someone no group speaks for, once Everyone says something else. They go along where they were as everyone was, and `kept` is where they have something of their own. */
export function following(now: Sheet, before: Sheet, after: Sheet, own: string[]): { sheet: Sheet; kept: { right: string; value: RightValue }[] } {
  const kept: { right: string; value: RightValue }[] = [];
  const values = managedRights.map((right) => {
    const value = right.read(now), was = right.read(before), to = right.read(after);
    if (sameValue(was, to) || own.includes(right.id)) return { right, value };
    if (sameValue(value, was)) return { right, value: to };
    if (!sameValue(value, to)) kept.push({ right: right.id, value });
    return { right, value };
  });
  return { sheet: released(now, reading(now, values)), kept };
}
/** A limit on what someone sees keeps them to their libraries. Once the last one is gone, so is that. */
export function released(before: Sheet, after: Sheet): Sheet {
  if (!after.defaults.access.libraryOnly || !jellyfinHasFamilyLimits(before.defaults.jellyfin) || jellyfinHasFamilyLimits(after.defaults.jellyfin)) return after;
  const { libraryOnly: _, ...access } = after.defaults.access;
  return { ...after, defaults: { ...after.defaults, access } };
}
/** What only Coast keeps of a sheet, for an account whose Jellyfin side Coast does not look after. */
export const coastOnly = ({ defaults, features }: Sheet): Sheet => ({
  defaults: { ...defaults, account: 'coast', serverId: undefined, connectionId: undefined, folders: [], jellyfin: {}, jellyfinConfiguration: undefined, jellyfinTimeZone: undefined,
    access: Object.fromEntries(Object.entries(defaults.access).filter(([key]) => key !== 'libraryOnly')) },
  features,
});

const days: Record<string, string> = { Everyday: 'Every day', Weekday: 'Weekdays', Weekend: 'Weekends' };
/** In whole minutes, so 7.999 is 8:00 and never 7:60. The end of the day is midnight, as the People pages write it. */
const clock = (hour: number) => { const minutes = Math.round(hour * 60); return minutes === 1440 ? 'midnight' : `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`; };
/** A value in words. `names` are the libraries by id. */
export function says(right: Right, value: RightValue, names: Record<string, string> = {}): string {
  switch (right.kind) {
    case 'feature': return value === null ? 'As everyone' : value ? 'On' : 'Off';
    case 'switch': return value ? 'On' : 'Off';
    case 'libraries': return value === 'all' ? 'All' : (value as string[]).length ? (value as string[]).map((id) => names[id] ?? 'A library').join(', ') : 'None';
    case 'age': return value === null ? 'None' : String(value);
    case 'bitrate': return value === null ? 'No limit' : `${value} Mbps`;
    case 'setting': {
      const { setting } = right, one = (id: string) => ('options' in setting! && setting.options.find(({ value }) => value === id)?.label) || names[id] || id;
      if (setting!.kind === 'switch') return value ? 'On' : 'Off';
      if (Array.isArray(value)) return value.map(one).join(', ') || 'None';
      return one(String(value)) || (setting!.kind === 'words' ? setting!.hint : '');
    }
    case 'hours': { const { windows } = value as Hours; return windows.length ? windows.map((one) => `${days[one.DayOfWeek] ?? one.DayOfWeek} ${clock(one.StartHour)} to ${clock(one.EndHour)}`).join(', ') : 'Always'; }
  }
}
