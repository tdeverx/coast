// How someone new gets in: an invite of one of three kinds, or an account an admin makes by hand. What each can be, as Coast has it today.
// Pure, so it can be tested.
import * as v from 'valibot';
import { passwordRequirements, usernameRequirements } from '../../src/lib/auth/registration';

/** Which Jellyfin account comes with it: none, one Coast makes and looks after, or their choice of that or one they have. */
export type Account = 'coast' | 'managed' | 'choice';
export const accounts: { value: Account; label: string; line: string }[] = [
  { value: 'coast', label: 'None', line: 'Only a Coast account' },
  { value: 'managed', label: 'Made for them', line: 'Coast looks after it, so limits hold' },
  { value: 'choice', label: 'They choose', line: 'Made for them, or one they have' },
];
export const accountOf = (account: Account) => accounts.find(({ value }) => value === account)!.label;

/** How it went for someone who used one. `look`: Coast cannot tell whether Jellyfin made their account, so an admin has to. */
export type Joined = { name: string; state: 'ready' | 'setting' | 'look' | 'failed' | 'gone'; /** Who they are now, while they are still there. */ id?: string };
export const went: Record<Joined['state'], string> = { ready: 'Ready', setting: 'Setting up', look: 'Needs a look', failed: 'Setup failed', gone: 'Account gone' };

export type Invite = {
  id: string;
  /** Only whoever sent it sees this. */
  name: string;
  group: string; account: Account;
  /** How long they stay a member, like `90 days`. Empty is for good. */
  member: string;
  used: number; of: number;
  until: string;
  /** Ends within a week. */
  soon?: boolean;
  /** Who sent it. */
  by: string;
  /** Its time ran out. */
  over?: boolean;
  /** Someone took it back. */
  back?: boolean;
  joined: Joined[];
};

/** The most Coast takes today. */
export const limits = { links: 20, people: 50, memberDays: 3650, label: 120 };

export type Status = 'open' | 'used' | 'over' | 'back';
/** In the order Coast decides it today: taken back, then used up, then ran out. */
export const statusOf = ({ back, used, of, over }: Invite): Status => (back ? 'back' : used >= of ? 'used' : over ? 'over' : 'open');
export const failed = ({ joined }: Invite) => joined.some(({ state }) => state === 'failed');
export const statuses: { value: Status | 'all' | 'failed'; label: string }[] = [
  { value: 'all', label: 'All' }, { value: 'open', label: 'Open' }, { value: 'used', label: 'Used up' },
  { value: 'over', label: 'Ran out' }, { value: 'back', label: 'Taken back' }, { value: 'failed', label: 'Setup failed' },
];
export const statusLabel = (invite: Invite) => statuses.find(({ value }) => value === statusOf(invite))!.label;

export type Which = { status: Status | 'all' | 'failed'; by: string; group: string; soon: boolean };
export const everything: Which = { status: 'all', by: '', group: '', soon: false };
/** The ones someone asked to see. Ending soon only means something for one that is still open. */
export const pick = (invites: Invite[], { status, by, group, soon }: Which) => invites.filter((one) =>
  (status === 'all' || (status === 'failed' ? failed(one) : statusOf(one) === status)) && (!by || one.by === by) && (!group || one.group === group) && (!soon || (!!one.soon && statusOf(one) === 'open')));

/** What came of them: how many went out, how many people used one, got all the way in, or did not. */
export const funnel = (invites: Invite[]) => {
  const joined = invites.flatMap(({ joined }) => joined), count = (state: Joined['state']) => joined.filter((one) => one.state === state).length;
  return { sent: invites.length, joined: joined.length, ready: count('ready'), failed: count('failed') };
};

/** A new link for one that is still open: the old one stops, and the new one is good for what was left. The new one keeps its place, the old one goes on under `id`. */
export const renewed = (invite: Invite, id: string): [Invite, Invite] => [{ ...invite, id, back: true }, { ...invite, used: 0, of: invite.of - invite.used, joined: [] }];

type Rule = { label: string; line: string; met: boolean };
const rules = (all: readonly { label: string; detail: string; schema: v.GenericSchema }[], value: string): Rule[] => all.map(({ label, detail, schema }) => ({ label, line: detail, met: v.safeParse(schema, value).success }));
/** What a username and a password have to be, the very rules Coast signs people up with. */
export const usernameRules = (value: string) => rules(usernameRequirements, value.trim());
export const passwordRules = (value: string) => rules(passwordRequirements, value);
export const met = (all: Rule[]) => all.every(({ met }) => met);

/** A link as Coast hands one out: the code is only ever shown once. Made up here. */
export function linkOf(code = Array.from(crypto.getRandomValues(new Uint8Array(43)), (byte) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[byte % 64]).join('')) {
  return `https://coast.example/invite#invite=${code}`;
}
