// Who is on the server and what they can do, in the shapes Coast answers with, and in words. Pure, so it can be tested.
import type { IconName } from 'coastal';
import type { AdminArea, AdminAreas, AdminLevel } from '#lib/auth/admin-areas.js';
import type { InviteDefaults, InviteServer } from '#lib/auth/invites.js';
import { jellyfinHasFamilyLimits } from '#lib/auth/jellyfin-preset.js';
import { baseSheet, filled, laid, managedRights, released, rightOf, rights, sameValue, says, sections, type AdminFeatures, type Base, type ServerFeatures, type Right, type RightValue, type Sheet } from '#lib/auth/rights.js';
import { day, many, time, weekday } from '../when';

export type Someone = {
  id: string; username: string; name: string | null; avatar: string | null; role: 'admin' | 'user'; owner: boolean; groupId: string | null;
  disabled: boolean; expiresAt: string | null; seenAt: string | null;
  /** Coast made and looks after their Jellyfin account. */
  managed: boolean;
  /** Whose home they are a profile in, without a password of their own. */
  homeOf: string | null;
  /** How many things are different for them than for their group. */
  exceptions: number; createdAt: string; mayChange: boolean;
};
export type Group = Sheet & { id: string; name: string; serverId: string | null; /** What it leaves to Everyone of what Jellyfin keeps. */ open: string[] };
export type Ask = { id: string; userId: string; right: string; value: RightValue; why: string; createdAt: string };
export type Everything = {
  you: { id: string; owner: boolean }; areas: AdminAreas; adminFeatures: AdminFeatures;
  /** What Everyone says: what of Coast they get, and what Jellyfin holds them to. */
  gets: ServerFeatures; base: Base;
  /** Whether admins may make a member an admin as well. */
  makes: boolean;
  may: { change: boolean; makeAdmins: boolean }; everyone: Someone[]; groups: Group[]; asks: Ask[];
};
export type Exception = { right: string; value: RightValue; until: string | null };
/** What one person has, what their group says, and what is theirs alone. */
export type Has = { id: string; managed: boolean; groupId: string | null; now: Sheet; group: Sheet | null; exceptions: Exception[] };
/** The account behind it: how they sign in, and what is held back of the server's own speed. Without a number it is the server's. */
export type Behind = { email: string | null; password: boolean; /** Whether something is asked for after the password. */ twice: boolean; stream: number | null; shared: number | null };
/** Someone who would like to send an invite. */
export type Wish = { id: string; userId: string; note: string };
export type Change = { right: string; from: RightValue; to: RightValue };
export type Missed = { id: string; username: string; message: string };
export type Library = { ItemId: string; Name?: string };
export type Server = InviteServer;
/** What Coast wrote down, as `GET admin/invites/overview` and `GET admin/members/:id` have it. */
export type Did = { id: string; event: string; createdAt: string; actor?: string | null; subjectName?: string | null; details?: Record<string, unknown> | null };
/** The rest there is to know about an account. */
export type Details = { source: string; inviter: string | null; provisioning: string | null; authority: string | null; authorityName: string | null; connections: { name: string; username: string | null; status: string }[]; audit: Did[];
  /** Jellyfin did not take the last change to what they can do. */
  remoteFailure: boolean;
  /** How their Jellyfin account stands. */
  remoteState: string | null;
  /** The group whoever they invite comes into, and how many in 30 days. Without one they may not. */
  memberPreset: string | null; quota: number | null;
  /** How many live in their home without an account of their own. */
  homeProfileCount: number;
};

export const nameOf = ({ name, username }: Pick<Someone, 'name' | 'username'>) => name || username;
export const roleOf = ({ owner, role }: Pick<Someone, 'owner' | 'role'>) => (owner ? 'Owner' : role === 'admin' ? 'Admin' : 'Member');
export const inside = (everyone: Someone[], group: string | null) => everyone.filter(({ role, groupId }) => role === 'user' && groupId === group);
/** The owner first, then the admins. */
export const runners = (everyone: Someone[]) => everyone.filter(({ role }) => role === 'admin').sort((one, other) => Number(other.owner) - Number(one.owner));
export const people = (count: number) => many(count, 'person', 'people');

const icons: Record<string, IconName> = {
  screen: 'film', music: 'music', book: 'book', comic: 'comic', game: 'gamepad', parties: 'party', sharing: 'share', requests: 'ticket', homeProfiles: 'home',
  playback: 'play', reader: 'file', social: 'friends', presence: 'broadcast', planning: 'calendar', personalisation: 'sparkle', cardTasteScores: 'star', api: 'key',
  libraries: 'library', age: 'shield', bitrate: 'hd', convert: 'refresh', hours: 'clock',
};
export const iconOf = ({ id, setting }: Pick<Right, 'id' | 'setting'>): IconName => setting?.icon ?? icons[id] ?? 'sliders';
export const labelOf = (id: string) => rightOf(id)?.label ?? 'Something Coast no longer has';
/** Everything else Jellyfin can hold someone to, by the name it stands under. It has a page of its own, because it is a lot and seldom needed. */
export const finer = [...Map.groupBy(rights.filter(({ setting }) => setting), ({ group }) => group!.name)].map(([name, rights]) => ({ name, rights }));
/** The rights on the page itself, by the name they stand under. What only Jellyfin keeps is there for an account Coast made in it. */
export const lines = (managed: boolean) => sections.filter((name) => name !== 'Jellyfin').map((name) => ({ name, rights: rights.filter((right) => right.section === name && (managed || !right.managed)) })).filter(({ rights }) => rights.length);

export type Choice = { value: string; label: string };
const ages = [6, 9, 12, 14, 16, 18], speeds = [4, 8, 20, 40, 80];
const none = 'none';
/** What there is to choose from, always with what it is set to now. `leaves`: it can be left to Everyone. */
export function choices(right: Right, value: RightValue, leaves = false): Choice[] {
  if (right.kind === 'feature') return [...(leaves || value === null ? [{ value: none, label: says(right, null) }] : []), { value: 'on', label: 'On' }, { value: 'off', label: 'Off' }];
  const known = right.kind === 'age' ? ages : speeds, all = typeof value === 'number' && !known.includes(value) ? [...known, value].sort((one, other) => one - other) : known;
  return [{ value: none, label: says(right, null) }, ...all.map((one) => ({ value: String(one), label: says(right, one) }))];
}
/** A value as one of those choices, and back. */
export const picked = (value: RightValue) => (value === null ? none : typeof value === 'boolean' ? (value ? 'on' : 'off') : String(value));
export const valueOf = (right: Right, choice: string): RightValue => (choice === none ? null : right.kind === 'feature' ? choice === 'on' : Number(choice));

/** How long something can last. The first is for good. */
export const lengths: Choice[] = [{ value: '', label: 'No end' }, { value: 'tonight', label: 'Until tonight' }, { value: 'week', label: 'For a week' }, { value: 'month', label: 'For a month' }];
/** How long an account can last. */
export const terms: Choice[] = [lengths[0]!, ...lengths.slice(2), { value: 'year', label: 'For a year' }];
/** When that is over, by the clock of whoever chooses. Tonight ends at midnight, and a month after 31 January is the last of February. */
export function endOf(length: string, now = new Date()): string | null {
  const end = new Date(now), later = (months: number) => { end.setMonth(now.getMonth() + months); if (end.getDate() !== now.getDate()) end.setDate(0); };
  if (length === 'tonight') end.setHours(24, 0, 0, 0);
  else if (length === 'week') end.setDate(now.getDate() + 7);
  else if (length === 'month') later(1);
  else if (length === 'year') later(12);
  else return null;
  return end.toISOString();
}
const dayOf = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
/** Whole days from the one to the other, also where the clock changes in between. */
const days = (from: Date, to: Date) => Math.round((dayOf(to).getTime() - dayOf(from).getTime()) / 86_400_000);
/** `Until tonight`, `Until Sunday`, `Until 24 January`. */
export function until(end: string | null, now = new Date()): string {
  if (!end) return 'No end';
  const at = new Date(end);
  if (at <= now) return 'Ends any moment';
  // Midnight belongs to the day before it.
  const last = new Date(at.getTime() - 1), left = days(now, last);
  return `Until ${left === 0 ? (days(now, at) ? 'tonight' : time(at)) : left === 1 ? 'tomorrow' : left < 7 ? weekday(last) : day(last, now)}`;
}
/** When an account ends, or that it did. */
export const member = (end: string | null, now = new Date()) => (end && new Date(end) <= now ? 'Ended' : until(end, now));
export function seen(at: string | null, now = new Date()): string {
  if (!at) return 'Not yet';
  const then = new Date(at), ago = days(then, now);
  return ago <= 0 ? (now.getTime() - then.getTime() < 120_000 ? 'Now' : 'Today') : ago === 1 ? 'Yesterday' : ago < 7 ? weekday(then) : day(then, now);
}
/** What there is to say about someone in a list. */
export function about(one: Someone, everyone: Someone[], now = new Date()): string | undefined {
  const home = one.homeOf && everyone.find(({ id }) => id === one.homeOf);
  return [one.disabled && 'Suspended', home && `${nameOf(home)}’s home`, one.expiresAt && member(one.expiresAt, now), one.exceptions > 0 && 'Something of their own'].filter(Boolean).join(', ') || undefined;
}

/** What a right is called where nothing around it says what it is about. */
const fullName = ({ label, group }: Right) => (group ? `${label} (${group.name})` : label);
/** What changes, in a line. `names` are the libraries by id. */
export const changesLine = (changes: Change[], names: Record<string, string> = {}) => changes.flatMap(({ right: id, from, to }) => { const right = rightOf(id); return right ? [`${fullName(right)}: ${says(right, from, names)} to ${says(right, to, names)}`] : []; }).join('. ');
/** Who did not get it, and why. */
export const missedWords = (missed: Missed[]) => (missed.length === 1 ? { what: `The change for ${missed[0]!.username}`, why: missed[0]!.message } : { what: `The change for ${missed.length} people`, why: missed.map(({ username, message }) => `${username}: ${message}`).join(' ') });

/** What someone should have: what their group says, with what is theirs alone over it. */
export const meant = ({ group, now, exceptions }: Has) => laid(group ?? now, exceptions);
/** Jellyfin takes a change a moment later, and until then they have what they had. */
export const underway = (right: Right, has: Has) => has.managed && !!right.managed && has.group?.defaults.account !== 'coast' && !sameValue(right.read(has.now), right.read(meant(has)));

/** Held to their libraries, by an age limit, hours or another limit of Jellyfin. Coast then keeps the rest away from them. */
export const held = ({ defaults }: Sheet) => !!defaults.access.libraryOnly || jellyfinHasFamilyLimits(defaults.jellyfin);
export const heldLine = 'Held to their libraries, so games, parties, Upcoming, sharing links, requests, recommendations, matches, home profiles, keys for apps and the new interface stay off.';
export const newLine = 'Something new to them stays off until they turn it on in their own settings.';
/** Why Coast would say no to this, so it can be said before anything is sent. */
export function refuses(sheet: Sheet): string | undefined {
  const { account, folders, jellyfin, sharingGrant } = sheet.defaults;
  if (account === 'coast') return undefined;
  if (!jellyfin.EnableAllFolders && !folders.length) return 'Choose at least one library.';
  if (!held(sheet)) return undefined;
  if (account !== 'managed') return 'An age limit or hours need a Jellyfin account that is made for them.';
  if (jellyfin.EnableAllFolders) return 'Choose which libraries first. With an age limit, hours or tags they can’t have all of them.';
  if (jellyfin.EnableContentDeletion || jellyfin.EnableContentDeletionFromFolders?.length) return 'Turn deleting files off first. It doesn’t go with an age limit, hours or tags.';
  if (sharingGrant) return 'Turn sharing links off first. They don’t go with an age limit or hours.';
  return undefined;
}

/** Whether Jellyfin keeps them out, and why or whether it knows. */
export function outside({ remoteState: state, remoteFailure }: Pick<Details, 'remoteState' | 'remoteFailure'>): { on: boolean; late: boolean; line?: string } {
  const on = !!state?.startsWith('disable'), late = !remoteFailure && (state === 'disable-pending' || state === 'restore-pending');
  return { on, late, line: remoteFailure || state === 'failed' ? 'Jellyfin didn’t take it' : late ? 'On its way to Jellyfin' : state === 'disabled-expiry' ? 'Their account ended' : state === 'disabled-external' ? 'Someone did this in Jellyfin' : undefined };
}
/** A number as it is written, or nothing. Only one Coast takes comes back. */
export function counted(text: string, most: number, whole = false): number | null | undefined {
  if (!text.trim()) return null;
  const value = Number(text);
  return value >= 1 && value <= most && (!whole || Number.isInteger(value)) ? value : undefined;
}

// A group that is being changed.
/** What a new group starts as: everything as the server says, and nothing in Jellyfin. */
export const blank = (): Sheet => ({ defaults: { account: 'coast', folders: [], jellyfin: {}, access: {}, preferences: {}, membershipDays: null }, features: {} });
export const sheetOf = ({ defaults, features }: Sheet): Sheet => ({ defaults, features });
export const accounts: (Choice & { value: InviteDefaults['account']; line: string })[] = [
  { value: 'coast', label: 'None', line: 'Only a Coast account' }, { value: 'managed', label: 'Made for them', line: 'Coast looks after it, so limits hold' }, { value: 'choice', label: 'They choose', line: 'Made for them, or one they have' },
];
/** Another kind of account, or on another server. What belonged to the server before goes, and a new one starts with all of its libraries. */
export function withAccount({ defaults, features }: Sheet, account: InviteDefaults['account'], server?: string): Sheet {
  const { libraryOnly, ...access } = defaults.access;
  if (account !== 'coast' && server === defaults.serverId && defaults.account !== 'coast') return { defaults: { ...defaults, account, access: account === 'managed' ? defaults.access : access }, features };
  const { serverId: _, connectionId: __, jellyfinConfiguration: ___, jellyfinTimeZone: ____, ...rest } = defaults;
  return { defaults: { ...rest, account, access, folders: [], jellyfin: account === 'coast' ? {} : { EnableAllFolders: true }, ...(account !== 'coast' && { serverId: server }) }, features };
}
/** A group on its page: what it says, and what it leaves to Everyone. */
export type Draft = { name: string; sheet: Sheet; open: string[] };
/** Everyone, as the group everyone is in. */
export const everyoneOf = ({ gets, base }: Pick<Everything, 'gets' | 'base'>): Draft => ({ name: 'Everyone', sheet: { ...baseSheet(base), features: gets }, open: [] });
/** What a new one leaves to Everyone: all of it. */
export const every = managedRights.map(({ id }) => id);
/** What it comes to, with what it leaves open as Everyone says it. `kept` is how it was. Of the libraries only the ones on its own server count. */
export function comesTo({ sheet, open }: Draft, kept: Sheet, everyone: Sheet, libraries?: Library[]): Sheet {
  const { folders } = everyone.defaults, there = libraries ? folders.filter((id) => libraries.some(({ ItemId }) => ItemId === id)) : folders;
  return released(kept, filled(sheet, open, { ...everyone, defaults: { ...everyone.defaults, folders: there } }));
}
/** The draft with one thing said by the group itself. What that says along is its own then too. */
export const saying = (draft: Draft, whole: Sheet, right: Right, value: RightValue): Draft => ({ ...draft, sheet: right.write(whole, value), open: draft.open.filter((id) => id !== right.id && !right.along?.includes(id)) });
/** The draft with one thing left to Everyone. */
export const leaving = (draft: Draft, right: Right): Draft => ({ ...draft, open: [...new Set([...draft.open, right.id, ...(right.along ?? [])])] });
/** What of Everyone is sent: only what changed, and of Jellyfin all that is not as an account starts out, with what that says along. */
export function everyoneBody(next: Sheet, kept: Sheet) {
  const start = baseSheet({}), other = managedRights.filter((right) => !sameValue(right.read(next), right.read(start))), along = other.flatMap((right) => right.along ?? []), now = managedRights.filter((right) => other.includes(right) || along.includes(right.id));
  return {
    features: Object.fromEntries(rights.filter((right) => right.kind === 'feature' && right.read(next) !== right.read(kept)).map((right) => [right.id, right.read(next) === true])),
    ...(managedRights.some((right) => !sameValue(right.read(next), right.read(kept))) && { rights: Object.fromEntries(now.map((right) => [right.id, right.read(next)])) }),
  };
}
/** Whether someone changed anything on the page. */
export const differs = (one: Sheet, other: Sheet) => one.defaults.account !== other.defaults.account || one.defaults.serverId !== other.defaults.serverId || rights.some((right) => !sameValue(right.read(one), right.read(other)));
/** What Coast is sent. The server goes along only where the group names it, so a group from before that keeps what it has. */
export const bodyOf = (name: string, sheet: Sheet, id?: string, open?: string[]) => ({ ...(id && { id }), name: name.trim(), sheet: sheetOf(sheet), ...(open && sheet.defaults.account !== 'coast' && { open }), ...(sheet.defaults.account !== 'coast' && sheet.defaults.serverId && { serverId: sheet.defaults.serverId }) });

// What admins get to.
export const areas: { id: AdminArea; label: string; icon: IconName; line?: string }[] = [
  { id: 'people', label: 'People', icon: 'friends' }, { id: 'requests', label: 'Requests', icon: 'ticket' }, { id: 'automations', label: 'Automations', icon: 'refresh' },
  { id: 'services', label: 'Services', icon: 'link' }, { id: 'server', label: 'Server', icon: 'server' },
  { id: 'titles', label: 'Titles and artwork', icon: 'image', line: 'What everyone sees of a title, and which book an audiobook is' },
];
export const levels: { value: AdminLevel; label: string }[] = [{ value: 'hidden', label: 'Hidden' }, { value: 'view', label: 'View' }, { value: 'change', label: 'Change' }];
/** There is no page to look at for titles, only the changing itself. */
export const levelsOf = (area: AdminArea) => levels.filter(({ value }) => area !== 'titles' || value !== 'view');
export function reach(all: AdminAreas): string {
  const open = areas.filter(({ id }) => all[id] === 'change');
  return open.length === areas.length ? 'Everything' : open.map(({ label }) => label).join(', ') || (areas.some(({ id }) => all[id] === 'view') ? 'Only looks' : 'Nothing');
}
/** The same where there is little room. */
export const reachCount = (all: AdminAreas) => { const many = areas.filter(({ id }) => all[id] === 'change').length; return many && many < areas.length ? `${many} of ${areas.length} parts` : reach(all); };
/** Why someone cannot be changed here, or what to know about them. */
export function said(who: Someone, { you, may }: Pick<Everything, 'you' | 'may'>): string | undefined {
  if (who.owner) return you.owner ? 'There is always one owner. Hand it over to an admin from their page.' : 'Nobody else can change the owner.';
  if (!may.change) return 'You can look, but not change this.';
  if (who.mayChange) return undefined;
  return who.id === you.id ? 'This is you. Only the owner can change an admin.' : 'Only the owner can change an admin.';
}

// What changed.
const events: Record<string, string> = {
  'account.access-updated': 'Access changed', 'account.updated': 'Account changed', 'account.suspended': 'Suspended', 'account.restored': 'Back again', 'account.deleted': 'Account deleted', 'account.expired': 'Account ended',
  'account.membership': 'Another end for the account', 'account.revoke-sessions': 'Signed out everywhere', 'account.password': 'New password', 'account.second-step-cleared': 'Second step turned off', 'account.strange-sign-in': 'A sign-in that wasn’t theirs', 'account.owner': 'Owner now', 'account.home-policy': 'Limits of the home changed', 'account.promoted': 'Has their own account now',
  'home.handover-offered': 'Offered a home', 'home.handover-declined': 'Home turned down', 'home.handover-withdrawn': 'Home no longer offered', 'home.handover': 'Home handed over',
  'home.invited': 'Asked into a home', 'home.joined': 'Joined a home', 'home.invitation-declined': 'Home invitation turned down', 'home.invitation-withdrawn': 'Home invitation taken back',
  'account.jellyfin-disable': 'Jellyfin switched off', 'account.jellyfin-restore': 'Jellyfin back on', 'invite.claimed': 'Joined with an invite', 'invite.ready': 'Ready to go', 'invite.provisioning-failed': 'Jellyfin account not made',
  'account.group': 'Group changed', 'account.exception': 'Something of their own', 'account.exception-lifted': 'No longer something of their own', 'account.exception-ended': 'Something of their own ended', 'group.deleted': 'Group deleted', 'admins.areas': 'What admins get to', 'server.features': 'Everyone changed',
  'member.grant-updated': 'What they may invite', 'member.approved': 'An invite to give away', 'member.denied': 'No invite to give away',
};
const text = (value: unknown) => (typeof value === 'string' ? value : undefined);
/** One thing that changed: what, and what about it. Nothing for what Coast wrote down for something else. */
export function didWords({ event, details }: Pick<Did, 'event' | 'details'>, names: Record<string, string> = {}, now = new Date()): { label: string; line?: string } | undefined {
  const label = events[event];
  if (!label) return undefined;
  const right = rightOf(text(details?.right) ?? '');
  if (event === 'account.group') return { label, line: details ? `${text(details.from) ?? 'No group'} to ${text(details.to) ?? 'no group'}` : undefined };
  if (event === 'account.exception' && right) { const end = text(details?.until); return { label: right.label, line: `${says(right, details!.value as RightValue, names)}${end ? `, until ${day(new Date(new Date(end).getTime() - 1), now)}` : ''}` }; }
  if (event === 'account.exception-lifted' && right) return { label: right.label, line: 'Back to how it was' };
  if (event === 'account.exception-ended' && Array.isArray(details?.rights)) return { label, line: details.rights.map((id) => labelOf(String(id))).join(', ') };
  if (event === 'group.deleted') return { label, line: text(details?.name) };
  if (event === 'server.features') return { label, line: Object.entries({ ...(details?.features ?? {}) as Partial<ServerFeatures>, ...(details?.rights ?? {}) as Base }).map(([id, value]) => { const right = rightOf(id); return right ? `${fullName(right)}: ${says(right, value, names)}` : labelOf(id); }).join(', ') || undefined };
  if (event === 'admins.areas') {
    const changed = Object.entries((details?.areas ?? {}) as Record<string, string>).map(([id, level]) => `${areas.find((area) => area.id === id)?.label ?? id}: ${levels.find(({ value }) => value === level)?.label ?? level}`);
    for (const [id, value] of Object.entries((details?.features ?? {}) as AdminFeatures)) {
      const feature = rightOf(id);
      if (feature) changed.push(`${feature.label}: ${says(feature, value ?? null)}`);
    }
    return { label, line: [...changed, ...(typeof details?.makes === 'boolean' ? [`Make admins: ${details.makes ? 'On' : 'Off'}`] : [])].join(', ') || undefined };
  }
  return { label };
}
/** The ones worth telling. Another group or something of their own writes down the change of access with it, so that is left out. */
export function told(all: Did[]): Did[] {
  const why = all.filter(({ event }) => event === 'account.group' || event.startsWith('account.exception'));
  return all.filter((one) => didWords(one) && !(one.event === 'account.access-updated' && why.some((other) => other.subjectName === one.subjectName && Math.abs(new Date(other.createdAt).getTime() - new Date(one.createdAt).getTime()) < 5000)));
}
