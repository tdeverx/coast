// What is going on: the parties you are in or asked to, requests, and for whoever looks after the server how many are watching. Read from Coast while someone can see it.
import type { Face, NoteAction, NoteContent } from 'coastal';
import type { MediaView } from '#lib/ui/types.js';
import { api } from '#lib/ui/client.js';
import { beginPlaybackGesture } from '#lib/playback/client.svelte.js';
import { plays } from '../plays.svelte';
import { joinSynced, leaveSynced, startSynced, syncedCommand, syncedPlayer } from '#lib/playback/synced/client.svelte.js';
import type { RoomState } from '#lib/playback/synced/model.js';
import { told } from '../notes/told';
import { shownOf } from '../titles';
import { readyNote, unready } from './party';

type Member = { userId: string; username: string; joined: boolean; avatar: string | null };
/** A party as Coast lists it. */
export type Room = { id: string; host: string; hostId: string; joined: boolean; paused: boolean; playingItem: MediaView | null; backgroundArtwork?: string; participants?: Member[] };
type Asked = { total: number; items: MediaView[]; /** What the profiles of their home wait for, for an owner who isn't an admin. */ home?: { total: number; items: MediaView[] } };

const and = (names: string[]) => (names.length < 3 ? names.join(' and ') : `${names[0]} and ${names.length - 1} others`);
const face = ({ username: name, avatar }: Pick<Member, 'username' | 'avatar'>): Face => ({ name, art: avatar ?? undefined });
/** What there is on the page of a party. */
export type PartyPage = { room: Room; name: string; art?: string; /** Everyone who is in it. You stand at the front once you are. */ people: Member[]; /** Asked, and not in it yet. */ asked: Member[]; inside: boolean; /** Its film plays in this browser, so what is said and done in it goes on here. */ here: boolean };
/** What became of a request, in a few words. */
const states: Record<string, string> = { Available: 'Ready to watch', Pending: 'Waiting for an answer', Declined: 'Has to wait', Failed: 'Didn’t arrive', Cancelled: 'Cancelled' };
/** As many requests as stand in the hub. The rest are behind the row that leads to all of them. */
const few = 3;

/** Into a party you are asked to, from wherever that was pressed. False when that did not work, which it says itself. */
export async function intoParty(id: string) {
  // Pressed by hand, so the film may start with its sound.
  beginPlaybackGesture('video');
  plays.with?.soon?.();
  try { await joinSynced(await api<RoomState>(`synced/${id}`, undefined, 'GET')); } catch (cause) { told.failed('Joining', cause); return false; }
}

export class Going {
  rooms = $state.raw<Room[]>([]);
  asked = $state.raw<Asked>({ total: 0, items: [] });
  /** How many are watching right now, for whoever may know. `null` while Coast is not sure. */
  watching = $state<number | null>();
  failed = $state(false);

  /** The last one that ended, still known for its page as that leaves. */
  #gone = $state.raw<Room>();
  /** Opens the page of a party. */
  see?: (id: string) => void;
  /** A party is over, or no longer yours to join. */
  ongone?: (id: string) => void;

  /** `can` says what whoever looks may see. `me` is their id. `requests` opens a page about requests, or the one with all of them, `backstage` the server's. */
  constructor(private can: () => { parties: boolean; requests: boolean; admin: boolean; locked?: boolean }, private me: () => string | undefined, private leads: { requests: (at?: string[]) => void; backstage: () => void }) {}

  #reading: AbortController | undefined;
  /** `only` reads the parties alone, which is all an invite needs. */
  read = async (only?: 'parties') => {
    this.#reading?.abort();
    const { signal } = (this.#reading = new AbortController()), { parties, requests, admin } = this.can();
    const [rooms, asked, streams] = await Promise.allSettled([
      parties ? api<Room[]>('synced', undefined, 'GET', { signal }) : Promise.resolve<Room[]>([]),
      only ? Promise.resolve(this.asked) : requests ? api<Asked>(`requests?preview=true&state=${admin ? 'pending' : 'all'}`, undefined, 'GET', { signal }) : Promise.resolve<Asked>({ total: 0, items: [] }),
      admin && !only ? api<{ active: number | null }>('providers/streams/count', undefined, 'GET', { signal }) : Promise.resolve(undefined),
    ]);
    if (signal.aborted) return;
    if (rooms.status === 'fulfilled') this.#take(rooms.value);
    if (asked.status === 'fulfilled') this.asked = asked.value;
    if (streams.status === 'fulfilled' && !only) this.watching = streams.value?.active;
    this.failed = [rooms, asked, streams].some(({ status }) => status === 'rejected');
  };
  #take(rooms: Room[]) {
    const over = this.rooms.filter(({ id }) => !rooms.some((room) => room.id === id));
    if (over.length) this.#gone = over.at(-1);
    this.rooms = rooms;
    for (const { id } of over) this.ongone?.(id);
  }
  /** Reads it now and every half minute for as long as `seen` says someone can see it. While `close` says they are looking right at it the parties are read every ten seconds, so an invite does not wait. Gives back how to stop. */
  watch = (seen: () => boolean, close: () => boolean = () => false) => {
    void this.read();
    let ticks = 0;
    const clock = setInterval(() => {
      ticks += 1;
      if (document.hidden) return;
      if (ticks % 3 === 0 && seen()) void this.read();
      else if (close()) void this.read('parties');
    }, 10_000);
    return () => { clearInterval(clock); this.#reading?.abort(); };
  };

  /** The party you are in. */
  readonly inside = $derived(this.rooms.find(({ joined }) => joined));
  /** Says it, and reads again once Coast has heard. What did not work shows as it was. */
  #say = (path: string, body: unknown = {}) => () => { void api(path, body).catch(() => { this.failed = true; }).finally(() => void this.read()); };
  /** Requests that were answered here. Coast passes an answer on in its own time, so the row leaves at once and the list is read again a little later. */
  #answered: string[] = $state.raw([]);
  /** Why an answer was refused, by request. It stands on the row, because a note is behind the open sidebar. */
  #refused: Record<string, string> = $state.raw({});
  #answer = (id: string, action: 'approve' | 'cancel') => () => {
    void api(`requests/${id}`, { action }).then(() => { this.#answered = [...this.#answered, id]; setTimeout(() => void this.read(), 4000); }, (cause) => { this.#refused = { ...this.#refused, [id]: cause instanceof Error ? cause.message : 'That didn’t go through.' }; told.failed('That answer', cause); void this.read(); });
  };

  /** The party that plays in this browser. What Coast says of that one comes at once, the list only now and then. */
  #plays = (room: Room) => (syncedPlayer.room?.id === room.id ? syncedPlayer.room : undefined);
  #members = (room: Room): Member[] => this.#plays(room)?.participants ?? room.participants ?? [];
  /** The page of a party, and once that is over what it last was. */
  page = (id: string): PartyPage | undefined => {
    const room = this.rooms.find((one) => one.id === id) ?? (this.#gone?.id === id ? this.#gone : undefined);
    if (!room) return;
    const all = this.#members(room), you = all.filter(({ userId }) => userId === this.me()), others = all.filter(({ userId }) => userId !== this.me());
    const item = room.playingItem, shown = item ? shownOf(item, true) : undefined;
    return { room, name: shown?.name ?? 'A party', art: room.backgroundArtwork ?? shown?.wide, inside: room.joined, here: room.joined && !!this.#plays(room),
      people: [...(room.joined ? you : []), ...others.filter(({ joined }) => joined)], asked: others.filter(({ joined }) => !joined) };
  };
  /** The same thing in one slim line, for that page: what is on, and what is left to do about it. `more` leads from there to the rest. */
  line = ({ room, here }: PartyPage, more?: () => void): NoteContent => {
    const said = this.#party(room), leave = said.actions?.at(-1);
    return { ...said, faces: undefined, big: undefined, open: more ?? (here ? () => plays.with?.full?.() : undefined),
      actions: more && here ? [{ text: 'See more', run: more }, leave!] : here ? [{ ...leave!, icon: undefined }] : said.actions };
  };
  /** Which note in the hub it came out of, and who stands on that. */
  rowOf = (id: string) => { const room = this.rooms.find((one) => one.id === id); return room && { from: `party-${id}`, faces: this.#party(room).faces }; };
  /** The party you are in, as the pill says it: only who else is there. */
  readonly party = $derived.by((): NoteContent | undefined => { const { inside } = this; return inside && { ...this.#party(inside), faces: this.#members(inside).filter(({ userId, joined }) => joined && userId !== this.me()).map(face) }; });

  /** Its row in the hub: small for an invite, three rows high while you are in it. It opens the page of the party. */
  #party(room: Room): NoteContent {
    const all = this.#members(room), others = all.filter(({ userId }) => userId !== this.me()), here = others.filter(({ joined }) => joined), open = this.see && (() => this.see!(room.id));
    const title = room.playingItem ? shownOf(room.playingItem, true).name : 'A party', art = room.backgroundArtwork ?? (room.playingItem ? shownOf(room.playingItem).wide : undefined);
    if (!room.joined) return { id: `party-${room.id}`, title, line: `${room.host} saved you a seat`, art, faces: [{ name: room.host, art: others.find(({ userId }) => userId === room.hostId)?.avatar ?? undefined }], open,
      actions: [{ text: 'Join', tone: 'success', run: () => void this.join(room.id) }, { text: `Decline ${room.host}’s invite`, icon: 'close', tone: 'danger', run: this.#say(`synced/${room.id}/decline`) }] };
    const leave: NoteAction = { text: 'Leave', icon: 'logout', tone: 'danger', run: () => void this.#leave(room) };
    return { id: `party-${room.id}`, title, line: here.length ? `With ${and(here.map(({ username }) => username))}` : others.length ? `Waiting for ${and(others.map(({ username }) => username))}` : 'Only you so far', art, faces: [...all.filter(({ userId }) => userId === this.me()), ...here].map(face), big: 'tall', open,
      // In it, but its film is not playing in this browser: after a reload, in another browser, or once it was stopped here. The same way in as an invite.
      ...(this.#plays(room) ? { actions: [...(open ? [{ text: 'See more', run: open }] : []), leave] } : { actions: [{ text: 'Join', tone: 'success' as const, run: () => void this.join(room.id) }, leave] }) };
  }
  /** Into a party: its film starts here, at the place the others are. */
  join = async (id: string) => {
    const came = await intoParty(id);
    void this.read();
    return came;
  };
  /** Out of it. The one that plays here goes through the player, which then knows. */
  #leave = async (room: Room) => {
    if (syncedPlayer.room?.id === room.id) await leaveSynced();
    else await api(`synced/${room.id}/leave`, {}).catch(() => { this.failed = true; });
    void this.read();
  };
  /** The party you host, for everyone. When that did not go through it plays on, and you are still in it. */
  end = async () => {
    const id = syncedPlayer.room?.id;
    await syncedCommand('end');
    if (syncedPlayer.room?.id === id && syncedPlayer.room?.ended) await leaveSynced();
    void this.read();
  };
  /** Asked whether you are ready, and put away. The page of the party still has it. */
  #later = $state<string>();
  /** The others wait until you say you are ready. By what is on, so the next one asks again. */
  readonly ready = $derived.by((): NoteContent[] => {
    const { room, userId } = syncedPlayer, id = `${room?.id} ${room?.mediaId}`;
    return room?.mediaId && this.#later !== id && unready(room, userId) ? [readyNote(id, () => void syncedCommand('ready', { ready: true }))] : [];
  });
  later = () => { const { room } = syncedPlayer; this.#later = `${room?.id} ${room?.mediaId}`; };
  /** They already watch with you. */
  with = (friendId: string) => !!syncedPlayer.room?.participants.some(({ userId, joined }) => userId === friendId && joined);
  /** Straight into what an Open friend watches. Coast makes a party of it, and their film goes on. */
  along = async (friendId: string) => {
    beginPlaybackGesture('video');
    plays.with?.soon?.();
    try {
      const { id } = await api<{ id: string }>('synced/open', { friendId });
      await joinSynced(await api<RoomState>(`synced/${id}`, undefined, 'GET'));
    } catch (cause) { told.failed('Joining', cause); }
    void this.read();
  };
  /** The same party whether someone starts by choosing a friend or a title. */
  start = async () => {
    if (!syncedPlayer.room) await startSynced();
    if (!syncedPlayer.room) throw new Error(syncedPlayer.notice || 'Could not create a party.');
    return syncedPlayer.room;
  };
  /** Asks a friend to what plays here. Without a party yet, that makes one. */
  invite = async (friendId: string) => {
    try {
      const room = await this.start();
      await api(`synced/${room.id}/invite`, { friendId });
    } catch (cause) { told.failed('Inviting', cause); }
    void this.read();
  };
  /** Someone asked for a title, and whoever looks after the server answers. */
  #wanted(item: MediaView): NoteContent {
    const { name, wide } = shownOf(item), who = item.captionActor, id = item.entryId!;
    return { id: `asked-${id}`, title: name, line: this.#refused[id] ?? (who ? `${who.username} asked for it` : 'Asked for'), art: wide, faces: who && [face({ username: who.username, avatar: who.avatar ?? null })], open: () => this.leads.requests(['people', `answer:${id}`]),
      actions: [{ text: `Approve ${name}`, icon: 'check', tone: 'success', run: this.#answer(id, 'approve') }, { text: `Decline ${name}`, icon: 'close', tone: 'danger', run: () => this.leads.requests(['people', `why:${id}`]) }] };
  }
  /** What became of one of your own. */
  #own(item: MediaView): NoteContent {
    const { name, wide } = shownOf(item), state = item.captionStatus?.label ?? '', id = item.entryId!;
    return { id: `mine-${id}`, title: name, line: this.#refused[id] ?? states[state] ?? 'On its way', art: wide, open: () => this.leads.requests(['list', `one:${id}`]), actions: state === 'Pending' ? [{ text: `Cancel ${name}`, icon: 'close', tone: 'danger', run: this.#answer(id, 'cancel') }] : undefined };
  }
  #server(news: number, needs?: NoteContent): NoteContent {
    return { id: 'server', icon: 'server', title: 'Backstage', line: needs ? needs.title : this.watching === undefined || this.watching === null ? undefined : this.watching ? `${this.watching} watching now` : 'Nobody’s watching', news: news || undefined, actions: needs?.actions, open: this.leads.backstage };
  }
  /** What always stands first: the party you are in, any you are asked to, and the way Backstage for whoever looks after the server. `needs` is what cannot wait there, and `news` how much else came. */
  pinned = (news = 0, needs?: NoteContent): NoteContent[] => [...this.rooms.toSorted((one, other) => Number(other.joined) - Number(one.joined)).map((room) => this.#party(room)), ...(this.can().admin || this.can().locked ? [this.#server(news, needs)] : [])];
  readonly #open = $derived(this.asked.items.filter(({ entryId }) => entryId && !this.#answered.includes(entryId)));
  /** Requests that wait for whoever looks after the server, as many as are known here, and how many there are. */
  readonly wanted = $derived(this.#open.map((item) => this.#wanted(item)));
  readonly total = $derived(Math.max(this.#open.length, this.asked.total - this.asked.items.length + this.#open.length));
  /** Whoever looks after the server answers requests, everyone else sees what became of their own, after what the profiles of their home ask for. Both get the way to the rest. */
  notes = (): NoteContent[] => {
    const { requests, admin } = this.can(), { total, home } = this.asked;
    if (!requests) return [];
    const shown = this.#open.slice(0, few), rest = total - shown.length;
    const theirs = (home?.items ?? []).filter(({ entryId }) => entryId && !this.#answered.includes(entryId)).slice(0, few);
    return [...theirs.map((item) => this.#wanted(item)), ...(home && home.total > theirs.length && theirs.length === few ? [{ id: 'asks', icon: 'ticket' as const, title: 'Requests at home', line: `${home.total - few} more waiting`, open: () => this.leads.requests(['people']) }] : []), ...shown.map((item) => (admin ? this.#wanted(item) : this.#own(item))), { id: 'requests', icon: 'ticket', title: admin ? 'Requests' : 'Your requests', line: admin ? (total ? (rest > 0 ? `${rest} more waiting` : undefined) : 'Nothing waits') : total ? (rest > 0 ? `${rest} more` : undefined) : 'Nothing asked for', open: () => this.leads.requests() }];
  };
}
