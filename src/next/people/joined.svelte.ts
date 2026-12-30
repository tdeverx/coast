// The invites of the server, as Coast keeps them, and what it takes to make one. A link is only ever handed back here, once.
import { invitePath } from '#lib/auth/invites.js';
import { api, message } from '#lib/ui/client.js';
import { told } from '../notes/told';
import { asks, everything, from, type Claim, type Details, type Group, type Invite, type Library, type Pages, type Server, type Which } from './joining';

type Stage = 'loading' | 'ready' | 'failed';
const get = <T>(path: string) => api<T>(path, undefined, 'GET');
const linkOf = (code: string) => location.origin + invitePath(code, true);

/** Something Coast is asked for. What is there stays until the new answer is, and only the last one asked counts. */
export class Read<T> {
  stage = $state<Stage>('loading');
  data = $state.raw<T>();
  #turn = 0;
  constructor(private ask: () => Promise<T>) {}
  load = async () => {
    const turn = ++this.#turn;
    if (this.data === undefined) this.stage = 'loading';
    try { const data = await this.ask(); if (turn === this.#turn) { this.data = data; this.stage = 'ready'; } }
    catch { if (turn === this.#turn && this.data === undefined) this.stage = 'failed'; }
  };
}
/** Something that comes a page at a time. */
export class Pile<T extends { id: string }> {
  stage = $state<Stage>('loading');
  items = $state.raw<T[]>([]);
  next = $state<string | null>(null);
  busy = $state(false);
  #turn = 0;
  /** More than the first page is there. */
  #deep = false;
  /** `ask` hears after which one to go on. */
  constructor(private ask: (before?: string) => Promise<Pages<T>>) {}
  /** From the start. `fresh`: what is there is about something else. */
  load = async (fresh = false) => {
    const turn = ++this.#turn;
    this.busy = false; this.#deep = false;
    if (fresh || this.stage !== 'ready') { this.items = []; this.next = null; this.stage = 'loading'; }
    try { const { items, next } = await this.ask(); if (turn === this.#turn) { this.items = items; this.next = next; this.stage = 'ready'; } }
    catch { if (turn === this.#turn && this.stage !== 'ready') this.stage = 'failed'; }
  };
  /** Again, for as long as someone looks at it. Not once they went on to older ones, which would go away under them. */
  watch = (also?: () => void) => {
    // by hand: as often as the hub looks at a party that waits for answers
    const clock = setInterval(() => { if (!document.hidden && this.stage === 'ready' && !this.#deep) { void this.load(); also?.(); } }, 10_000);
    return () => clearInterval(clock);
  };
  more = async () => {
    if (!this.next || this.busy) return;
    const turn = this.#turn;
    this.busy = this.#deep = true;
    try { const { items, next } = await this.ask(this.next); if (turn === this.#turn) { this.items = [...this.items, ...items]; this.next = next; } }
    catch (cause) { if (turn === this.#turn) told.say({ icon: 'warning', tone: 'danger', title: 'The rest didn’t load', line: message(cause) }); }
    finally { if (turn === this.#turn) this.busy = false; }
  };
}

export class Joining {
  /** The ones that still work, the newest first. */
  readonly open = new Pile<Invite>((before) => get(`admin/invites?${asks({ ...everything, status: 'open' }, before)}`));
  readonly groups = new Read<Group[]>(() => get('admin/invites/presets'));
  readonly servers = new Read<Server[]>(() => get('admin/invites/servers'));
  readonly came = new Read<{ letters: boolean; funnel: { event: string; total: number }[] }>(() => get('admin/invites/overview'));

  which = $state.raw<Which>({ ...everything });
  /** Everyone who sent one, of the ones that were looked at. */
  senders = $state.raw<string[]>([]);
  readonly found = new Pile<Invite>(async (before) => {
    const which = this.which, { items, next } = await get<Pages<Invite>>(`admin/invites?${asks(which, before)}`);
    this.senders = [...new Set([...this.senders, ...items.flatMap(({ issuer }) => issuer ?? [])])].sort();
    return { items: from(items, which.by), next };
  });
  look(which: Partial<Which>) { this.which = { ...this.which, ...which }; void this.found.load(true); }

  libraries = ({ authorityId }: Server) => get<Library[]>(`admin/invites/libraries?${new URLSearchParams({ connectionId: authorityId! })}`);
  /** Hands back the links. */
  async invite(body: object) { const { issued } = await api<{ issued: { code: string }[] }>('admin/invites', body); return issued.map(({ code }) => linkOf(code)); }
  /** Into a group. They are new, so there is nobody to ask first. */
  into = async (id: string, groupId: string) => { const path = `admin/people/${id}/group`, { version } = await api<{ version: string }>(path, { groupId }); await api(path, { groupId, confirm: version }); };
  async makeAccount(body: { username: string; password: string; email?: string; role: 'admin' | 'user' }) { return api<{ id: string; username: string }>('admin/users', body); }
}

/** One invite, and who joined with it. */
export class One {
  readonly invite: Read<Details>;
  readonly joined: Pile<Claim>;
  /** What is being done to it. */
  busy = $state('');
  constructor(readonly id: string) {
    this.invite = new Read(() => get(`admin/invites/${id}`));
    this.joined = new Pile((before) => get(`admin/invites/${id}/claims${before ? `?before=${before}` : ''}`));
  }
  load = async () => { await Promise.all([this.invite.load(), this.joined.load()]); };
  async #does<T>(what: string, run: () => Promise<T>) { this.busy = what; try { return await run(); } finally { this.busy = ''; } }
  /** Stops working from now on. Whoever joined with it stays. */
  takeBack = () => { const run = () => this.#does('back', async () => { await api(`admin/invites/${this.id}`, undefined, 'DELETE'); await this.load(); }); return run().catch((cause) => told.failed('The invite', cause, run)); };
  /** The old link stops, and a new one is good for what was left. Hands back that link, and which invite it now is. */
  renew = () => this.#does('renew', async () => { const { id, code } = await api<{ id: string; code: string }>(`admin/invites/${this.id}/regenerate`, {}); return { id, link: linkOf(code) }; });
  /** An admin looked whether Jellyfin made the account: it is there under this ID, or it is not and they can try again. */
  looked = (who: string, name: string, remoteId?: string) => { const run = () => this.#does(who, async () => { await api(`admin/members/${who}/review`, remoteId ? { remoteId } : { verifiedAbsent: true }); await this.joined.load(); }); return run().catch((cause) => told.failed(name, cause, run)); };
}
