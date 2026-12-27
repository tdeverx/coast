// How someone new gets in: an invite of one of three kinds, or an account an admin makes by hand. What Coast keeps of an invite, in words, and what it is sent to make one.
// Pure, so it can be tested.
import * as v from 'valibot';
import { emptyInviteDefaults, inviteBatchLimit, type InviteDefaults, type InviteServer } from '#lib/auth/invites.js';
import { jellyfinHasFamilyLimits } from '#lib/auth/jellyfin-preset.js';
import { passwordRequirements, usernameRequirements } from '#lib/auth/registration.js';
import { day } from '../title/pages';

/** Which Jellyfin account comes with it: none, one Coast makes and looks after, or their choice of that or one they have. */
export type Account = InviteDefaults['account'];
export const accounts: { value: Account; label: string; line: string }[] = [
  { value: 'coast', label: 'None', line: 'Only a Coast account' },
  { value: 'managed', label: 'Made for them', line: 'Coast looks after it, so limits hold' },
  { value: 'choice', label: 'They choose', line: 'Made for them, or one they have' },
];
export const accountOf = (account: Account) => accounts.find(({ value }) => value === account)!.label;
/** What Coast calls a preset. */
export type Group = { id: string; name: string; defaults: InviteDefaults; serverId: string | null };
export type Server = InviteServer;
export type Library = { ItemId: string; Name?: string };

/** The most Coast takes. */
export const limits = { links: inviteBatchLimit, people: 50, days: 30, memberDays: 3650, label: 120 };
export const within = (text: string, most: number) => { const value = Number(text); return !!text.trim() && Number.isInteger(value) && value >= 1 && value <= most; };

// The invites that went out.
/** As the list has it. */
export type Invite = {
  id: string; label: string; presetName: string | null; issuer: string | null; status: 'active' | 'claimed' | 'expired' | 'revoked';
  claimCount: number; maxUses: number; expiresAt: string;
  /** The list only looks at this when it is asked for the ones where it did. */
  hasSetupFailure: boolean;
};
/** As its own page has it. */
export type Details = Invite & { presetId: string | null; issuerId: string | null; account: Account; membershipDays: number | null; /** Where its letter went. */ email: string | null };
export type Pages<T> = { items: T[]; next: string | null };

/** Only whoever sent it gave it a name. */
export const nameOf = ({ label, presetName }: Pick<Invite, 'label' | 'presetName'>) => label || presetName || 'Invite';
export const statuses = [
  { value: 'all', label: 'All', asks: '' }, { value: 'open', label: 'Open', asks: 'active' }, { value: 'used', label: 'Used up', asks: 'claimed' },
  { value: 'over', label: 'Ran out', asks: 'expired' }, { value: 'back', label: 'Taken back', asks: 'revoked' }, { value: 'failed', label: 'Setup failed', asks: 'setup-failed' },
] as const;
export const statusLabel = ({ status }: Pick<Invite, 'status'>) => statuses.find(({ asks }) => asks === status)!.label;
export const until = ({ expiresAt }: Pick<Invite, 'expiresAt'>, now?: Date) => day(new Date(expiresAt), now);
export const usedOf = ({ claimCount, maxUses }: Pick<Invite, 'claimCount' | 'maxUses'>) => `${claimCount} of ${maxUses}`;
export const about = (one: Invite, now?: Date) => [one.presetName ?? 'No group', one.hasSetupFailure ? 'setup failed' : one.status === 'active' ? `until ${until(one, now)}` : statusLabel(one).toLowerCase()].join(', ');
/** What to call the day it ends. One that was used up or taken back stopped before it. */
export const ends = ({ status }: Pick<Invite, 'status'>) => (status === 'active' ? 'Works until' : status === 'expired' ? 'Worked until' : 'Was good until');
export const memberFor = (days: number | null) => (days === null ? 'No end' : days === 1 ? '1 day' : `${days} days`);

export type Which = { status: (typeof statuses)[number]['value']; /** The username of whoever sent it. */ by: string; group: string; soon: boolean };
export const everything: Which = { status: 'all', by: '', group: '', soon: false };
/** What Coast is asked for. Ending soon only means something for one that is still open. */
export function asks({ status, by, group, soon }: Which, before?: string) {
  const which = soon && status === 'all' ? 'open' : status;
  return new URLSearchParams(Object.entries({ status: statuses.find(({ value }) => value === which)!.asks, issuer: by, preset: group, expiry: soon ? 'week' : '', before: before ?? '' }).filter(([, value]) => value)).toString();
}
/** Coast finds a sender by a part of the name, so the ones who only look like it are left out here. */
export const from = (rows: Invite[], by: string) => (by ? rows.filter(({ issuer }) => issuer === by) : rows);

/** What came of them in the last 30 days. */
export function funnel(rows: { event: string; total: number }[]) {
  const count = (event: string) => rows.find((row) => row.event === event)?.total ?? 0;
  return { sent: count('invite.issued'), joined: count('invite.claimed'), ready: count('invite.ready'), failed: count('invite.provisioning-failed') };
}

/** Someone who used one, and how it went. */
export type Claim = { id: string; username: string; userId: string | null; readyAt: string | null; provisioning: string | null; failed: boolean };
/** `look`: Coast cannot tell whether Jellyfin made their account, so an admin has to. */
export type Went = 'ready' | 'setting' | 'look' | 'failed' | 'gone';
export const went: Record<Went, string> = { ready: 'Ready', setting: 'Setting up', look: 'Needs a look', failed: 'Setup failed', gone: 'Account gone' };
export const wentOf = ({ readyAt, userId, provisioning, failed }: Omit<Claim, 'id' | 'username'>): Went =>
  (!userId ? 'gone' : readyAt ? 'ready' : provisioning === 'uncertain' ? 'look' : failed ? 'failed' : 'setting');

// A new one.
export type Form = {
  name: string; group: string; account: Account; server: string;
  /** Where its letter goes. Empty is only a link to hand over. */
  email: string;
  libraries: string[]; /** Every library, and the ones that come later. */ every: boolean;
  /** How many days they stay a member. Empty is for good. */
  member: string;
  /** How many days the link works. */
  days: string; of: string; links: string;
};
/** With limits it only holds on an account Coast looks after, so what they are on may not change. */
export const limited = (group?: Group) => !!group && (!!group.defaults.access.libraryOnly || jellyfinHasFamilyLimits(group.defaults.jellyfin));
export const usable = (servers: Server[]) => servers.filter(({ authorityId }) => authorityId);
/** What the form takes over from the group. */
export function takes(group: Group | undefined, servers: Server[]): Pick<Form, 'group' | 'account' | 'server' | 'libraries' | 'every' | 'member'> {
  const { account, folders, jellyfin, membershipDays } = group?.defaults ?? emptyInviteDefaults, there = usable(servers);
  return { group: group?.id ?? '', account, server: (account !== 'coast' && group?.serverId) || (there.length === 1 ? there[0]!.id : ''), libraries: [...folders], every: jellyfin.EnableAllFolders === true, member: membershipDays === null ? '' : String(membershipDays) };
}
export const blank = (servers: Server[]): Form => ({ name: '', email: '', ...takes(undefined, servers), days: '7', of: '1', links: '1' });
/** A letter goes to one person, so then there is one link, good for one. */
export const mailed = (form: Pick<Form, 'email'>) => !!form.email.trim();
export const address = (text: string) => /^[^\s@]+@[^\s@]+$/.test(text.trim());
/** Why some kinds of account can't be picked. */
export const why = (servers: Server[], group?: Group) => (!servers.length ? 'Jellyfin is not connected' : !usable(servers).length ? 'Coast needs a Jellyfin key to make accounts' : limited(group) ? `${group!.name} has limits only this can hold` : undefined);
export const kinds = (servers: Server[], group?: Group) => accounts.map((one) => ({ ...one, disabled: one.value === 'coast' ? limited(group) : !usable(servers).length || (limited(group) && one.value !== 'managed') }));
export const good = (form: Form, servers: Server[], group?: Group) =>
  !!form.name.trim() && (mailed(form) ? address(form.email) : within(form.of, limits.people) && within(form.links, limits.links)) && within(form.days, limits.days) && (!form.member || within(form.member, limits.memberDays))
  && !kinds(servers, group).find(({ value }) => value === form.account)!.disabled
  && (form.account === 'coast' || (usable(servers).some(({ id }) => id === form.server) && (form.every || !!form.libraries.length)));

/** What Coast is sent. A group nobody changed anything about goes along as it is by then, and else with what is different. */
export function bodyOf(form: Form, servers: Server[], group?: Group) {
  const body = { label: form.name.trim(), days: Number(form.days), maxUses: mailed(form) ? 1 : Number(form.of), count: mailed(form) ? 1 : Number(form.links), presetId: group?.id, ...(mailed(form) && { email: form.email.trim() }) };
  const start = takes(group, servers), same = (Object.keys(start) as (keyof typeof start)[]).every((key) => String(start[key]) === String(form[key]));
  if (same) return body;
  const { serverId: _, connectionId: __, jellyfinConfiguration, jellyfinTimeZone, ...rest } = group?.defaults ?? emptyInviteDefaults, membershipDays = form.member ? Number(form.member) : null;
  if (form.account === 'coast') return { ...body, defaults: { ...rest, account: form.account, membershipDays, folders: [], jellyfin: {} } };
  // What was set for one server means nothing on another.
  const kept = start.server === form.server, { EnableAllFolders: ___, ...jellyfin } = kept ? rest.jellyfin : {};
  return { ...body, serverId: form.server, defaults: { ...rest, account: form.account, membershipDays, serverId: form.server, connectionId: servers.find(({ id }) => id === form.server)?.authorityId ?? undefined,
    folders: form.every ? [] : form.libraries, jellyfin: form.every ? { ...jellyfin, EnableAllFolders: true } : jellyfin, ...(kept && { jellyfinConfiguration, jellyfinTimeZone }) } };
}
/** The last day a link works, for how many days it is given. */
export const lastDay = (days: number, now = new Date()) => (days === 1 ? 'Tomorrow' : day(new Date(+now + days * 86_400_000), now));

// An account by hand.
type Rule = { label: string; line: string; met: boolean };
const rules = (all: readonly { label: string; detail: string; schema: v.GenericSchema }[], value: string): Rule[] => all.map(({ label, detail, schema }) => ({ label, line: detail, met: v.safeParse(schema, value).success }));
/** What a username and a password have to be, the very rules Coast signs people up with. */
export const usernameRules = (value: string) => rules(usernameRequirements, value.trim());
export const passwordRules = (value: string) => rules(passwordRequirements, value);
export const met = (all: Rule[]) => all.every(({ met }) => met);
