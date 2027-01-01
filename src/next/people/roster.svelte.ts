// Everyone on the server, their groups and what they asked for, as Coast keeps them. Every change is sent by itself, one after the other, and then read again.
import type { AdminAreas } from '#lib/auth/admin-areas.js';
import { rightOf, sameValue, type GroupFeature, type RightValue, type Sheet } from '#lib/auth/rights.js';
import { api, ApiError, change, message } from '#lib/ui/client.js';
import { told } from '../notes/told';
import { Homes } from '../settings/yours/homes.svelte';
import { bodyOf, everyoneBody, everyoneOf, inside, labelOf, meant, missedWords, nameOf, refuses, type Ask, type Behind, type Change, type Details, type Did, type Draft, type Everything, type Has, type Library, type Missed, type Server, type Someone, type Wish } from './access';

const get = <T>(path: string) => api<T>(path, undefined, 'GET');
type Look = { version: string; changes: Change[] };
/** What moving someone would change. */
export type Move = { who: Someone } & Look;
/** Several going to one group, looked at and not done yet. */
export type Moving = { to: string | null; moves: Move[] };
export type Effect = { id: string; username: string; changes: Change[] };

export class People {
  stage = $state<'loading' | 'ready' | 'failed' | 'closed'>('loading');
  #all = $state.raw<Everything>();
  /** What was set for someone and is still on its way, by person and right. */
  #waits = $state.raw<Record<string, RightValue>>({});
  #has = $state.raw<Record<string, Has>>({});
  #details = $state.raw<Record<string, Details>>({});
  #libraries = $state.raw<Record<string, Library[]>>({});
  /** People who could not be read. */
  lost = $state.raw<string[]>([]);
  did = $state.raw<Did[]>([]);
  /** Who asks for an invite to give away. */
  wishes = $state.raw<Wish[]>([]);
  #behind = $state.raw<Record<string, Behind>>({});
  /** The homes that were looked at. Each keeps its own, so a change on its way stays with the home it was for. */
  #homes = new Map<string, Homes>();
  servers = $state.raw<Server[]>([]);
  #last: Promise<unknown> = Promise.resolve();
  #turn = 0;

  /** `quiet`: what is shown stays until the new answer is there. */
  load = async (quiet = false) => {
    const turn = ++this.#turn;
    if (!quiet) this.stage = 'loading';
    try { const all = await get<Everything>('admin/people'); if (turn !== this.#turn) return; this.#all = all; this.stage = 'ready'; }
    catch (cause) { if (turn !== this.#turn) return; if (cause instanceof ApiError && cause.status === 403) this.stage = 'closed'; else if (!quiet) this.stage = 'failed'; return; }
    void this.#changed();
  };
  /** What changed, and who asks for an invite. Without it the rest still works. */
  async #changed() { try { const { audit, requests } = await get<{ audit: Did[]; requests: Wish[] }>('admin/invites/overview'); this.did = audit; this.wishes = requests; } catch { /* It comes with the next change. */ } }

  readonly everyone = $derived(this.#all?.everyone ?? []);
  readonly groups = $derived(this.#all?.groups ?? []);
  readonly asks = $derived(this.#all?.asks ?? []);
  readonly you = $derived(this.#all?.you ?? { id: '', owner: false });
  readonly may = $derived(this.#all?.may ?? { change: false, makeAdmins: false });
  readonly makes = $derived(this.#all?.makes ?? false);
  readonly areas = $derived(this.#all?.areas);
  readonly adminFeatures = $derived(this.#all?.adminFeatures);
  /** Everyone, as the group everyone is in. */
  readonly base = $derived(everyoneOf(this.#all ?? { gets: {} as Everything['gets'], base: {} }));
  /** What someone is changing about a group and has not saved, by its ID. It stays while they go through its pages. */
  drafts = $state.raw<Record<string, Draft>>({});
  draft = (id: string, to?: Draft) => { const { [id]: _, ...rest } = this.drafts; this.drafts = to ? { ...rest, [id]: to } : rest; };
  one = (id: string | undefined | null) => this.everyone.find((one) => one.id === id);
  group = (id: string | undefined | null) => this.groups.find((one) => one.id === id);
  inside = (group: string | null) => inside(this.everyone, group);

  has = (id: string): Has | undefined => this.#has[id];
  behind = (id: string): Behind | undefined => this.#behind[id];
  home = (id: string) => { let home = this.#homes.get(id); if (!home) this.#homes.set(id, (home = new Homes(id))); return home; };
  details = (id: string): Details | undefined => this.#details[id];
  /** What someone has, with what is theirs alone and what was just set. */
  value(id: string, right: string): RightValue { const key = `${id} ${right}`, has = this.#has[id]!, own = has.exceptions.find((one) => one.right === right); return key in this.#waits ? this.#waits[key]! : own ? own.value : rightOf(right)!.read(has.now); }
  /** One person, and what else there is to know about them. */
  read = async (id: string) => {
    this.lost = this.lost.filter((one) => one !== id);
    try { const { account, ...has } = await get<Has & { account: Behind }>(`admin/people/${id}`); this.#has = { ...this.#has, [id]: has }; this.#behind = { ...this.#behind, [id]: account }; } catch { if (!this.#has[id]) this.lost = [...this.lost, id]; }
    try { const details = await get<Details>(`admin/members/${id}`); this.#details = { ...this.#details, [id]: details }; if (details.authority) void this.seek(details.authority); } catch { /* The rest is still there. */ }
  };

  /** The libraries of a Jellyfin server, by whoever Coast asks it as. */
  libraries = (authority: string | null | undefined) => (authority ? this.#libraries[authority] : undefined);
  /** What every library that was read is called. */
  readonly names = $derived(Object.fromEntries(Object.values(this.#libraries).flat().map(({ ItemId, Name }) => [ItemId, Name ?? 'A library'])));
  seek = async (authority: string) => {
    if (this.#libraries[authority]) return;
    try { const found = await get<Library[]>(`admin/invites/libraries?${new URLSearchParams({ connectionId: authority })}`); this.#libraries = { ...this.#libraries, [authority]: found }; } catch { /* Then they have no name, and cannot be chosen. */ }
  };
  serve = async () => { try { this.servers = await get<Server[]>('admin/invites/servers'); } catch { /* Then a group keeps the server it has. */ } };

  /** One after the other, and what is shown is read again after it, also when it did not work. */
  #run<T>(work: () => Promise<T>, id?: string): Promise<T> {
    const running = this.#last.then(async () => {
      try { return await work(); } finally { await Promise.all([this.load(true), id && this.one(id) && this.#has[id] ? this.read(id) : undefined]); }
    });
    this.#last = running.catch(() => {});
    return running;
  }
  /** Says it when it did not work, with a way to try again. */
  async #does(what: string, work: () => Promise<unknown>, id?: string): Promise<boolean> {
    const send = () => this.#run(work, id);
    try { await send(); return true; } catch (cause) { told.failed(what, cause, send); return false; }
  }
  /** Who Coast could not reach with it. */
  #tell(missed: Missed[] | undefined) { if (!missed?.length) return; const { what, why } = missedWords(missed); told.failed(what, new Error(why)); }

  /** Something else for one person. What their group says already takes it away again. */
  set = async (who: Someone, id: string, value: RightValue, until: string | null) => {
    const right = rightOf(id), has = this.#has[who.id];
    if (!right || !has) return;
    const no = refuses(right.write(meant(has), value));
    if (no) { told.failed(`${right.label} for ${nameOf(who)}`, new Error(no)); return; }
    const key = `${who.id} ${id}`;
    this.#waits = { ...this.#waits, [key]: value };
    await this.#does(`${right.label} for ${nameOf(who)}`, async () => this.#tell((await api<{ missed: Missed[] }>(`admin/people/${who.id}/exceptions`, { right: id, value, until })).missed), who.id);
    // Only when nothing newer was set meanwhile.
    if (key in this.#waits && sameValue(this.#waits[key]!, value)) { const { [key]: _, ...rest } = this.#waits; this.#waits = rest; }
  };
  back = (who: Someone, id: string) => this.#does(`${labelOf(id)} for ${nameOf(who)}`, async () => this.#tell((await api<{ missed: Missed[] }>(`admin/people/${who.id}/exceptions/${encodeURIComponent(id)}`, {}, 'DELETE')).missed), who.id);

  role = (who: Someone, role: Someone['role']) => this.#does(`The role of ${nameOf(who)}`, () => api(`admin/users/${who.id}`, { role }, 'PATCH'), who.id);
  suspend = (who: Someone, disabled: boolean) => this.#does(`Your change to ${nameOf(who)}`, () => api(`admin/users/${who.id}`, { disabled }, 'PATCH'), who.id);
  email = (who: Someone, email: string) => this.#does(`The email of ${nameOf(who)}`, () => api(`admin/users/${who.id}`, { email }, 'PATCH'), who.id);
  /** Throws, so the form that asked can say it. */
  password = (who: Someone, password: string) => this.#run(() => api(`admin/users/${who.id}`, { password }, 'PATCH'), who.id);
  /** For someone who lost what their second step asks for. The password alone is enough then. */
  once = (who: Someone) => this.#does(`The second step of ${nameOf(who)}`, () => api(`admin/users/${who.id}/second-step`, {}, 'DELETE'), who.id);
  /** Nothing leaves it to the server. */
  speed = (who: Someone, what: { personalBitrateMbps: number | null } | { sharedBitrateMbps: number | null }) => this.#does(`The speed for ${nameOf(who)}`, () => api(`admin/users/${who.id}`, what, 'PATCH'), who.id);
  /** Keeps them out of Jellyfin, or lets them back in. */
  shut = (who: Someone, on: boolean) => this.#does(`Jellyfin for ${nameOf(who)}`, () => api(`admin/members/${who.id}`, { action: on ? 'jellyfin-disable' : 'jellyfin-restore' }), who.id);
  /** Into which group they may invite, and how many in 30 days. Without a group they may not. */
  lets = (who: Someone, presetId: string | null, limit?: number) => this.#does(`Invites for ${nameOf(who)}`, () => api(`admin/invites/grant/${who.id}`, { presetId, limit }), who.id);
  /** Yes to one invite, and what group it is for, or no. */
  grant = ({ id, userId }: Wish, presetId?: string) => this.#does('Your answer', () => api(`admin/invites/grant/${userId}`, { requestId: id, decision: presetId ? 'approved' : 'denied', presetId }), userId);
  lasts = (who: Someone, expiresAt: string | null) => this.#does(`The end for ${nameOf(who)}`, () => api(`admin/members/${who.id}`, { action: 'membership', expiresAt }), who.id);
  signOut = async (who: Someone) => { if (await this.#does(`Signing ${nameOf(who)} out`, () => api(`admin/members/${who.id}`, { action: 'revoke-sessions' }), who.id)) told.say({ icon: 'check', tone: 'success', title: `${nameOf(who)} is signed out everywhere` }); };
  /** Hands back whether they are gone. */
  remove = (who: Someone) => this.#does(`Deleting ${nameOf(who)}`, () => api(`admin/users/${who.id}`, {}, 'DELETE'));
  /** Throws when it can't be, like with another password. Whoever did it is an admin after it, so the rest of Coast is read again too. */
  hand = (who: Someone, password: string) => this.#run(() => change('admin/owner', { to: who.id, password }), who.id);

  open = (changes: { areas?: Partial<AdminAreas>; features?: Partial<Record<GroupFeature, boolean | null>>; makes?: boolean }) => this.#does('What admins get to', () => api('admin/areas', changes));

  /** Yes, with what and until when, or no. */
  settle = (ask: Ask, yes?: { value: RightValue; until: string | null }) => this.#does('Your answer', () => api(`admin/asks/${ask.id}`, yes ? { grant: true, ...yes } : { grant: false }), ask.userId);

  /** What moving them would change. Nothing is done yet. */
  async look(who: Someone[], to: string | null): Promise<Moving> {
    const moves: Move[] = [];
    for (const one of who) moves.push({ who: one, ...await api<Look>(`admin/people/${one.id}/group`, { groupId: to }) });
    return { to, moves };
  }
  /** Moves them as it was looked at. Hands back who stayed where they were, and why. */
  move = ({ to, moves }: Moving) => this.#run(async () => {
    const stayed: { who: Someone; why: string }[] = [], missed: Missed[] = [];
    for (const { who, version } of moves) {
      try { missed.push(...(await api<{ missed: Missed[] }>(`admin/people/${who.id}/group`, { groupId: to, confirm: version })).missed); } catch (cause) { stayed.push({ who, why: message(cause) }); }
    }
    this.#tell(missed);
    return stayed;
  }, moves.length === 1 ? moves[0]!.who.id : undefined);

  /** What saving a group would change, person by person. */
  weigh = async (name: string, sheet: Sheet, id?: string, open?: string[]) => { const { version, effects } = await api<{ version: string; effects: Effect[] }>('admin/groups', bodyOf(name, sheet, id, open)); return { version, effects: effects.filter(({ id }) => this.one(id)?.role !== 'admin') }; };
  /** Saves it as it was looked at, and hands back which one it is. */
  save = (name: string, sheet: Sheet, confirm: string, id?: string, open?: string[]) => this.#run(async () => {
    const saved = await api<{ id: string; missed: Missed[] }>('admin/groups', { ...bodyOf(name, sheet, id, open), confirm });
    // An admin may still stand in a group from when they were a member. It says nothing about them any more.
    this.#tell(saved.missed.filter(({ id }) => this.one(id)?.role !== 'admin'));
    return saved.id;
  });
  /** The same for Everyone, which also reaches the groups that leave it open. */
  weighAll = (sheet: Sheet) => api<{ version: string; effects: Effect[] }>('admin/everyone', everyoneBody(sheet, this.base.sheet));
  saveAll = (sheet: Sheet, confirm: string) => { const body = everyoneBody(sheet, this.base.sheet); return this.#run(async () => this.#tell((await api<{ missed: Missed[] }>('admin/everyone', { ...body, confirm })).missed)); };
  drop = (id: string, name: string) => this.#does(`Deleting ${name}`, () => api(`admin/groups/${id}`, {}, 'DELETE'));
}
