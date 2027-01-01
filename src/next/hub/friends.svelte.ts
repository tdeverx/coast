// Who your friends are and what each is on, in the order they are shown. Read from Coast every half minute while someone can see them.
import type { IconName, NoteContent } from 'coastal';
import type { FriendEntry, HomePerson } from '#lib/social/model.js';
import { api } from '#lib/ui/client.js';
import { asker } from '../ask.svelte';
import { picturedAs, smallOf } from '../pictures';
import { hows, order, seen, type How } from './statuses';

/** What someone is on right now, as Coast tells it. */
type Checkin = { userId: string; title: string; href: string; category: string; artwork?: string; available?: boolean; canOpen?: boolean; collected?: boolean; progress: number | null };
export type Doing = { name: string; href: string; art?: string; sign: IconName; done?: number };
export type Known = { id: string; /** Of the friendship, to end it. */ key: string; /** Someone at home where one of the two has no account: no parties. */ home: boolean; name: string; /** The name their page goes by, where whoever looks can open it. */ page?: string; art?: string; how: How; /** What they watch can be joined right now, without an invite. */ joins?: boolean; doing?: Doing; seen?: string; status?: (typeof hows)[How]; note: NoteContent };

/** More than this and the rest waits behind one row. */
const most = 6;
/** A page of friends, as Coast hands them out. One more than that means there is another. */
const page = 60;
const signs: Record<string, IconName> = { music: 'music', book: 'book', comic: 'comic', game: 'gamepad' };

export class Friends {
  #list = $state.raw<FriendEntry[]>([]);
  #on = $state.raw<Map<string, Checkin>>(new Map());
  #gone = $state.raw<Known>();
  now = $state(Date.now());
  /** Read at least once. */
  ready = $state(false);
  failed = $state(false);
  /** Asked to be your friend, and no answer yet. */
  asked = $state.raw<string[]>([]);
  /** Whoever lives with you and can be asked by name, because one of you has no account. */
  near = $state.raw<HomePerson[]>([]);
  /** Why the last one could not be asked. */
  refused = $state<string>();
  readonly all = $derived.by(() => this.#list.map((friend) => this.#known(friend)).toSorted((one, other) => Number(this.pinned(other)) - Number(this.pinned(one)) || order(one.how, !!one.doing) - order(other.how, !!other.doing) || one.name.localeCompare(other.name)));
  /** Those with an account, so with parties. */
  readonly accounts = $derived(this.all.filter(({ home }) => !home));
  /** Everyone who is not offline, and whoever is pinned. */
  readonly around = $derived(this.all.filter((friend) => friend.how !== 'offline' || this.pinned(friend)));
  /** The first of them, and the way to everyone. */
  readonly rows = $derived.by((): NoteContent[] => {
    const shown = this.around.slice(0, most), rest = this.all.length - shown.length;
    return [...shown.map(({ note }) => note), { id: 'everyone', icon: 'friends', title: shown.length && rest ? 'Everyone else' : 'All friends', line: !this.all.length ? 'Nobody yet' : !shown.length ? 'Nobody is around' : rest ? `${rest} more` : undefined, open: () => this.meet() }];
  });

  /** `me` is who looks. `pins` are whoever they keep at the top, and `keep` saves that. `meet` opens the page of one of them, or without an id the page with everyone. */
  constructor(private me: () => string | undefined, private pins: () => string[], private keep: (pins: string[]) => void, private meet: (id?: string) => void,
    /** Joins what an Open friend watches, when parties are there. `inside` says whether they already watch with you. */
    private party?: { join: (id: string) => void; inside: (id: string) => boolean }) {}

  /** One who was just removed is still known, for the page that leaves. */
  of = (id: string) => this.all.find((friend) => friend.id === id) ?? (this.#gone?.id === id ? this.#gone : undefined);
  pinned = ({ id }: { id: string }) => this.pins().includes(id);
  pin = ({ id }: { id: string }) => this.keep(this.pinned({ id }) ? this.pins().filter((one) => one !== id) : [...this.pins(), id]);

  #reading: AbortController | undefined;
  /** Everyone, and what each is on. The pages are read one after the other, and only as many as there are. */
  read = async () => {
    this.#reading?.abort();
    const reading = (this.#reading = new AbortController()), { signal } = reading;
    try {
      const on = api<Checkin[]>('social/checkins', undefined, 'GET', { signal }).catch(() => [] as Checkin[]);
      const list: FriendEntry[] = [];
      for (let at = 1; at <= 10; at += 1) {
        const rows = await api<FriendEntry[]>(`social/friends?state=accepted&home=true&page=${at}`, undefined, 'GET', { signal });
        list.push(...rows.slice(0, page));
        if (rows.length <= page) break;
      }
      const doing = new Map<string, Checkin>();
      for (const one of await on) if (!doing.has(one.userId)) doing.set(one.userId, one);
      if (signal.aborted) return;
      this.#list = list; this.#on = doing; this.now = Date.now(); this.ready = true; this.failed = false;
    } catch { if (!signal.aborted) this.failed = true; }
  };
  /** Whoever you asked and has not answered, and who is left to ask at home. */
  waiting = async () => {
    void api<HomePerson[]>('social/friends?state=home', undefined, 'GET').then((all) => { this.near = all; }, () => {});
    try { const me = this.me(); this.asked = (await api<FriendEntry[]>('social/friends?state=pending&home=true&page=1', undefined, 'GET')).filter((one) => one.requestedBy === me).map((one) => one.username); } catch { /* The list stays as it was. */ }
  };
  /** Reads them now and every half minute for as long as `seen` says someone can see them. Gives back how to stop. */
  watch = (seen: () => boolean) => {
    void this.read();
    const clock = setInterval(() => { if (!document.hidden && seen()) void this.read(); }, 30_000);
    return () => { clearInterval(clock); this.#reading?.abort(); };
  };
  /** By their username, or someone at home by who they are. */
  ask = async (who: { username: string } | { userId: string }) => {
    this.refused = undefined;
    try { await api('social/friends', who); await this.waiting(); void this.read(); } catch (error) { this.refused = error instanceof Error ? error.message : 'That did not work.'; }
  };
  /** Asks first. */
  remove = (friend: Known, then: () => void) => {
    asker.now = { title: `Remove ${friend.name}?`, message: `You and ${friend.name} no longer see each other’s activity. You can ask again later.`, yes: 'Remove', danger: true, run: () => {
      this.#gone = friend; then();
      const before = this.#list;
      this.#list = before.filter((one) => one.userId !== friend.id);
      if (this.pinned(friend)) this.pin(friend);
      api(`social/friends/${friend.key}`, { action: 'remove' }).catch(() => { this.#list = before; this.failed = true; });
    } };
  };

  #known(friend: FriendEntry): Known {
    const { userId: id, username: name } = friend, on = this.#on.get(id), how: How = friend.open && friend.activityStatus === 'online' ? 'open' : friend.activityStatus, status = hows[how], art = friend.avatar ?? undefined;
    const doing: Doing | undefined = on && { name: on.title, href: on.href, art: smallOf(picturedAs(on.artwork, { ...on, kind: on.category })[0]), sign: signs[on.category] ?? 'film', done: on.progress ?? undefined };
    const away = how === 'offline' ? seen(friend.lastActiveAt, this.now) : undefined;
    const joins = !friend.home && how === 'open' && on?.category === 'screen' && !!this.party && !this.party.inside(id);
    const note: NoteContent = { id: `friend-${id}`, title: name, line: doing?.name ?? away ?? status?.label ?? 'Offline', art: doing?.art, faces: [{ name, art, status, pinned: this.pinned({ id }) }], sign: doing?.sign, actions: joins ? [{ text: 'Join', tone: 'success', run: () => this.party!.join(id) }] : undefined, open: () => this.meet(id) };
    return { id, key: friend.id, home: !!friend.home, name, page: friend.page ?? (friend.home ? undefined : name), art, how, joins, doing, seen: away, status, note };
  }
}
