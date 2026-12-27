// Everyone on the server, their groups, what they asked for and what was changed. All made up, and kept for as long as the page is open.
import { answer, areas, mayMakeAdmin, levels, newAdmin, rightOf, rights, says, type Answer, type Areas, type Exception, type Level, type Limits, type Rights, type Role, type Value } from './access';

const files = { ...import.meta.glob('../notes/faces/*.svg', { eager: true, query: '?url', import: 'default' }), ...import.meta.glob('../hub/faces/*.svg', { eager: true, query: '?url', import: 'default' }) } as Record<string, string>;
const faceOf = (id: string) => Object.entries(files).find(([path]) => path.endsWith(`/${id}.svg`))?.[1];

export type Someone = {
  id: string; name: string; face?: string; role: Role;
  /** What admins see and change of the server. One answer for all of them, so every admin holds the same. */
  areas: Areas; group: string;
  /** What is different for them, by right. */
  except: Record<string, Exception>;
  /** What an automation changed for a while. */
  automated: Record<string, Exception>;
  /** Whose home they are a profile in, without an account of their own. The home sets limits too. */
  home?: { of: string; limits: Limits };
  standing?: 'low';
  until?: string; seen: string; suspended?: boolean;
};
export type Group = { id: string; name: string; rights: Rights };
export type Asked = { id: string; who: string; right: string; value: string; why: string };
export type Did = { id: number; who: string; what: string; line: string; when: string };
/** What a change to a group means for one person. */
export type Effect = { who: Someone; changes: { label: string; from: string; to: string }[] };

/** How long something can last. The first is for good. */
export const lengths = [{ value: '', label: 'No end' }, { value: 'tonight', label: 'Until tonight' }, { value: 'Sunday', label: 'Until Sunday' }, { value: '31 December', label: 'Until 31 December' }, { value: '24 January', label: 'Until 24 January' }];

const everything = ['Films', 'Series', 'Documentaries', 'Kids'];
const groups = (): Group[] => [
  { id: 'friends', name: 'Friends', rights: { screen: 'on', music: 'on', games: 'on', reading: 'on', parties: 'on', links: 'on', libraries: everything, age: 'None', bitrate: '40 Mbps', convert: 'on', requests: '5', approval: 'itself', invites: '3', profiles: '5', 'auto-lists': 'use', 'auto-notes': 'use', 'auto-requests': 'off' } },
  { id: 'family', name: 'Family', rights: { screen: 'on', music: 'on', games: 'off', reading: 'on', parties: 'on', links: 'off', libraries: everything, age: 'None', bitrate: '40 Mbps', convert: 'on', requests: '2', approval: 'admin', invites: 'None', profiles: 'None', 'auto-lists': 'use', 'auto-notes': 'use', 'auto-requests': 'off' } },
  { id: 'members', name: 'Members', rights: { screen: 'on', music: 'off', games: 'off', reading: 'off', parties: 'on', links: 'off', libraries: ['Films', 'Series'], age: 'None', bitrate: '20 Mbps', convert: 'off', requests: '1', approval: 'admin', invites: 'None', profiles: 'None', 'auto-lists': 'off', 'auto-notes': 'off', 'auto-requests': 'off' } },
];
/** What the owner opened for the admins. */
const admins = (): Areas => ({ ...newAdmin(), server: 'hidden' });
const someone = (name: string, group: string, more: Partial<Someone> = {}): Someone => ({ id: name.toLowerCase(), name, face: faceOf(name.toLowerCase()), role: 'member', areas: admins(), group, except: {}, automated: {}, seen: 'Today', ...more });
const everyone = (): Someone[] => [
  someone('Morgan', 'friends', { role: 'owner', seen: 'Now' }),
  someone('Rowan', 'friends', { role: 'admin' }),
  someone('Joss', 'friends', { except: { bitrate: { value: '80 Mbps' } }, seen: 'Now' }),
  someone('Devi', 'friends', { automated: { bitrate: { value: '80 Mbps', until: 'tonight', by: 'Quiet evenings' } } }),
  someone('Mira', 'members', { until: '31 December', seen: 'Monday' }),
  someone('Pip', 'family', { home: { of: 'Morgan', limits: { age: '12', libraries: ['Films', 'Kids'], bitrate: '20 Mbps', parties: 'off' } } }),
  someone('June', 'family', { home: { of: 'Morgan', limits: { age: '16' } }, except: { requests: { value: '5', until: 'Sunday' } } }),
  someone('Sol', 'family', { home: { of: 'Morgan', limits: {} }, standing: 'low', seen: 'Yesterday' }),
];

/** What low standing leaves, and what the server itself can do. */
const low: Limits = { requests: '1', bitrate: '20 Mbps' }, server: Limits = {};
const reasons = { group: undefined, standing: 'Low standing allows no more', server: 'The server allows no more' };

export class People {
  all = $state<Someone[]>(everyone());
  groups = $state<Group[]>(groups());
  asked = $state<Asked[]>([
    { id: 'june', who: 'june', right: 'bitrate', value: '80 Mbps', why: 'Film night' },
    { id: 'mira', who: 'mira', right: 'music', value: 'on', why: 'For the drive home' },
    { id: 'devi', who: 'devi', right: 'invites', value: '10', why: 'Two friends from work' },
  ]);
  did = $state<Did[]>([
    { id: 3, who: 'Rowan', what: 'Requests a week for June', line: '2 to 5, until Sunday', when: '18:20' },
    { id: 2, who: 'Quiet evenings', what: 'Highest quality for Devi', line: '40 Mbps to 80 Mbps, until tonight', when: '18:00' },
    { id: 1, who: 'Morgan', what: 'Server for admins', line: 'View to Hidden', when: 'Yesterday' },
  ]);
  /** Who is looking: the owner, or an admin. */
  you = $state('morgan');
  #next = 4;

  readonly me = $derived(this.one(this.you)!);
  one(id: string) { return this.all.find((one) => one.id === id); }
  group(id: string) { return this.groups.find((one) => one.id === id); }
  readonly inside = (group: string) => this.all.filter((one) => one.group === group);

  can(who: Someone, id: string, group: Rights = this.group(who.group)!.rights): Answer {
    return answer(rightOf(id), { group, exception: who.except[id], automation: who.automated[id], standing: who.standing && low, home: who.home?.limits, server });
  }
  /** Why it is not simply what the group says. */
  why(who: Someone, { why, until, by }: Answer): string | undefined {
    const text = why === 'exception' ? `Only for ${who.name}` : why === 'automation' ? by : why === 'home' ? `${who.home!.of}’s home allows no more` : reasons[why];
    return text && [text, until && `until ${until}`].filter(Boolean).join(', ');
  }

  #write(what: string, line: string) { this.did.unshift({ id: this.#next++, who: this.me.name, what, line, when: 'Now' }); }
  /** Something else for one person. What the group says already is no exception. */
  except(who: Someone, id: string, value: Value, until = who.except[id]?.until) {
    const right = rightOf(id), before = says(right, this.can(who, id).value), group = this.group(who.group)!.rights[id];
    if (says(right, value) === says(right, group)) delete who.except[id]; else who.except[id] = { value, until: until || undefined };
    // What someone sets by hand counts from now on.
    delete who.automated[id];
    this.#write(`${right.label} for ${who.name}`, `${before} to ${says(right, value)}${until && who.except[id] ? `, until ${until}` : ''}`);
  }
  lasts(who: Someone, id: string, until: string) {
    who.except[id] = { value: who.except[id].value, until: until || undefined };
    this.#write(`${rightOf(id).label} for ${who.name}`, until ? `Until ${until}` : 'No end');
  }
  back(who: Someone, id: string) {
    delete who.except[id]; delete who.automated[id];
    this.#write(`${rightOf(id).label} for ${who.name}`, `Back to ${this.group(who.group)!.name}`);
  }
  move(who: Someone, to: string) {
    if (who.group === to) return;
    const from = this.group(who.group)!.name;
    who.group = to;
    this.#write(who.name, `${from} to ${this.group(to)!.name}`);
  }
  role(who: Someone, role: Role) {
    if (who.role === role) return;
    who.role = role;
    if (role === 'admin') who.areas = { ...this.admins };
    this.#write(who.name, role === 'admin' ? 'Is an admin now' : 'Is no admin any more');
  }
  /** What every admin holds. Without one yet, what the next one starts with. */
  get admins(): Areas { return this.all.find(({ role }) => role === 'admin')?.areas ?? this.all.find(({ role }) => role === 'member')?.areas ?? newAdmin(); }
  /** For the admins as a group: a change for one is a change for all of them. */
  area(id: string, level: Level) {
    const name = (one: Level) => levels.find(({ value }) => value === one)!.label, before = this.admins[id];
    if (before === level) return;
    this.#write(`${areas.find((area) => area.id === id)!.label} for admins`, `${name(before)} to ${name(level)}`);
    for (const one of this.all) if (one.role !== 'owner') one.areas[id] = level;
  }
  /** Whether admins may make a member an admin as well. The owner's alone to start with, and only the owner's to say. */
  makes = $state(false);
  letMake(on: boolean) {
    if (this.makes === on || this.me.role !== 'owner') return;
    this.makes = on;
    this.#write('Make admins for admins', on ? 'Off to On' : 'On to Off');
  }
  /** Whether whoever is looking may make an admin. */
  get mayMake() { return mayMakeAdmin(this.me, this.makes); }
  /** There is always exactly one owner, so the one before becomes an admin. */
  hand(who: Someone) {
    const before = this.me;
    this.#write(who.name, `Owner now, after ${before.name}`);
    before.areas = { ...this.admins };
    before.role = 'admin';
    who.role = 'owner';
    this.you = who.id;
  }
  suspend(who: Someone, on: boolean) { who.suspended = on; this.#write(who.name, on ? 'Suspended' : 'Back again'); }
  /** With their profiles, which have no account of their own. */
  remove(who: Someone) {
    this.all = this.all.filter((one) => one.id !== who.id && one.home?.of !== who.name);
    this.asked = this.asked.filter((ask) => this.one(ask.who));
    this.#write(who.name, 'Deleted');
  }

  /** Whether someone has that username already. */
  taken = (username: string) => !!this.one(username.trim().toLowerCase());
  /** An account an admin made by hand, to hand over with its password. Only the owner makes an admin. */
  join(username: string, role: Role, group: string): string {
    const id = username.trim().toLowerCase();
    this.all.push(someone(id, group, { role: role === 'admin' && this.mayMake ? 'admin' : 'member', areas: { ...this.admins }, seen: 'Not yet' }));
    this.#write(id, `Account made, in ${this.group(group)!.name}`);
    return id;
  }
  /** Something that is about no one person's rights, like an invite. */
  wrote(what: string, line: string) { this.#write(what, line); }

  /** A new profile in someone's home, with the same as the others in it. */
  born(of: Someone): string {
    const id = `profile-${this.#next}`;
    this.all.push({ ...someone('New profile', of.group), id, seen: 'Not yet', home: { of: of.name, limits: { age: '12' } } });
    this.#write('New profile', `In ${of.name}’s home`);
    return id;
  }

  settle(ask: Asked, yes?: { value: string; until: string }) {
    const who = this.one(ask.who)!;
    if (yes) this.except(who, ask.right, yes.value, yes.until); else this.#write(`${rightOf(ask.right).label} for ${who.name}`, 'Declined');
    this.asked = this.asked.filter(({ id }) => id !== ask.id);
  }

  /** What saving these for a group would change, person by person. Whoever has something of their own keeps it. */
  effects(group: string, next: Rights): Effect[] {
    return this.inside(group).map((who) => ({ who, changes: rights.flatMap((right) => {
      const from = says(right, this.can(who, right.id).value), to = says(right, this.can(who, right.id, next).value);
      return from === to ? [] : [{ label: right.label, from, to }];
    }) })).filter(({ changes }) => changes.length);
  }
  save(group: Group, name: string, next: Rights) {
    const lines = rights.filter((right) => says(right, group.rights[right.id]) !== says(right, next[right.id])).map((right) => `${right.label}: ${says(right, next[right.id])}`);
    if (name !== group.name) lines.unshift(`Called ${name}`);
    group.name = name;
    group.rights = $state.snapshot(next) as Rights;
    this.#write(name, lines.join(', '));
  }
  make(): string {
    const id = `group-${this.#next}`;
    this.groups.push({ id, name: 'New group', rights: $state.snapshot(this.groups.at(-1)!.rights) as Rights });
    this.#write('New group', 'Made');
    return id;
  }
  drop(group: Group) { this.groups = this.groups.filter(({ id }) => id !== group.id); this.#write(group.name, 'Deleted'); }
}
