// What is going on: the parties you are in or asked to, requests, and for whoever looks after the server how many are watching. Read from Coast while someone can see it.
import type { Face, NoteAction, NoteContent } from 'coastal';
import type { MediaView } from '#lib/ui/types.js';
import { api } from '#lib/ui/client.js';
import { beginPlaybackGesture } from '#lib/playback/client.svelte.js';
import { plays } from '../plays.svelte';
import { joinSynced, leaveSynced, startSynced, syncedPlayer } from '#lib/playback/synced/client.svelte.js';
import type { RoomState } from '#lib/playback/synced/model.js';
import { told } from '../notes/told';
import { shownOf } from '../titles';

type Member = { userId: string; username: string; joined: boolean; avatar: string | null };
/** A party as Coast lists it. */
export type Room = { id: string; host: string; hostId: string; joined: boolean; paused: boolean; playingItem: MediaView | null; backgroundArtwork?: string; participants?: Member[] };
type Asked = { total: number; items: MediaView[] };

const and = (names: string[]) => (names.length < 3 ? names.join(' and ') : `${names[0]} and ${names.length - 1} others`);
const face = ({ username: name, avatar }: Pick<Member, 'username' | 'avatar'>): Face => ({ name, art: avatar ?? undefined });
/** What became of a request, in a few words. */
const states: Record<string, string> = { Available: 'Ready to watch', Pending: 'Waiting for an answer', Declined: 'Has to wait', Failed: 'Didn’t arrive', Cancelled: 'Cancelled' };
/** As many requests as stand in the hub. The rest are behind the row that leads to all of them. */
const few = 3;

export class Going {
  rooms = $state.raw<Room[]>([]);
  asked = $state.raw<Asked>({ total: 0, items: [] });
  /** How many are watching right now, for whoever may know. `null` while Coast is not sure. */
  watching = $state<number | null>();
  failed = $state(false);

  /** `can` says what whoever looks may see. `me` is their id. `requests` opens the page with all requests, `backstage` the server's. */
  constructor(private can: () => { parties: boolean; requests: boolean; admin: boolean }, private me: () => string | undefined, private leads: { requests: () => void; backstage: () => void }) {}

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
    if (rooms.status === 'fulfilled') this.rooms = rooms.value;
    if (asked.status === 'fulfilled') this.asked = asked.value;
    if (streams.status === 'fulfilled' && !only) this.watching = streams.value?.active;
    this.failed = [rooms, asked, streams].some(({ status }) => status === 'rejected');
  };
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
  #answer = (id: string, action: 'approve' | 'decline' | 'cancel') => () => {
    void api(`requests/${id}`, { action }).then(() => { this.#answered = [...this.#answered, id]; setTimeout(() => void this.read(), 4000); }, (cause) => { this.#refused = { ...this.#refused, [id]: cause instanceof Error ? cause.message : 'That didn’t go through.' }; told.failed('That answer', cause); void this.read(); });
  };

  /** Its row in the hub: small for an invite, three rows high while you are in it. */
  #party(room: Room): NoteContent {
    const others = (room.participants ?? []).filter(({ userId }) => userId !== this.me()), here = others.filter(({ joined }) => joined);
    const title = room.playingItem ? shownOf(room.playingItem, true).name : 'A party', art = room.backgroundArtwork ?? (room.playingItem ? shownOf(room.playingItem).wide : undefined);
    if (!room.joined) return { id: `party-${room.id}`, title, line: `${room.host} saved you a seat`, art, faces: [{ name: room.host, art: others.find(({ userId }) => userId === room.hostId)?.avatar ?? undefined }],
      actions: [{ text: 'Join', tone: 'success', run: () => void this.#join(room) }, { text: `Decline ${room.host}’s invite`, icon: 'close', tone: 'danger', run: this.#say(`synced/${room.id}/decline`) }] };
    const leave: NoteAction = { text: 'Leave', icon: 'logout', tone: 'danger', run: () => void this.#leave(room) };
    return { id: `party-${room.id}`, title, line: here.length ? `With ${and(here.map(({ username }) => username))}` : others.length ? `Waiting for ${and(others.map(({ username }) => username))}` : 'Only you so far', art, faces: here.map(face), big: 'tall',
      // In it, but its film is not playing in this browser: after a reload, in another browser, or once it was stopped here. The same way in as an invite.
      ...(syncedPlayer.room?.id === room.id ? { actions: [leave], open: () => plays.with?.full?.() } : { actions: [{ text: 'Join', tone: 'success' as const, run: () => void this.#join(room) }, leave] }) };
  }
  /** Into a party: its film starts here, at the place the others are. */
  #join = async (room: Room) => {
    // Pressed by hand, so the film may start with its sound.
    beginPlaybackGesture('video');
    plays.with?.soon?.();
    try { await joinSynced(await api<RoomState>(`synced/${room.id}`, undefined, 'GET')); } catch (cause) { told.failed('Joining', cause); }
    void this.read();
  };
  /** Out of it. The one that plays here goes through the player, which then knows. */
  #leave = async (room: Room) => {
    if (syncedPlayer.room?.id === room.id) await leaveSynced();
    else await api(`synced/${room.id}/leave`, {}).catch(() => { this.failed = true; });
    void this.read();
  };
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
  /** Asks a friend to what plays here. Without a party yet, that makes one. */
  invite = async (friendId: string) => {
    try {
      if (!syncedPlayer.room) await startSynced();
      if (!syncedPlayer.room) throw new Error(syncedPlayer.notice || 'Could not create a party.');
      await api(`synced/${syncedPlayer.room.id}/invite`, { friendId });
    } catch (cause) { told.failed('Inviting', cause); }
    void this.read();
  };
  /** Someone asked for a title, and whoever looks after the server answers. */
  #wanted(item: MediaView): NoteContent {
    const { name, wide } = shownOf(item), who = item.captionActor, id = item.entryId!;
    return { id: `asked-${id}`, title: name, line: this.#refused[id] ?? (who ? `${who.username} asked for it` : 'Asked for'), art: wide, faces: who && [face({ username: who.username, avatar: who.avatar ?? null })],
      actions: [{ text: `Approve ${name}`, icon: 'check', tone: 'success', run: this.#answer(id, 'approve') }, { text: `Decline ${name}`, icon: 'close', tone: 'danger', run: this.#answer(id, 'decline') }] };
  }
  /** What became of one of your own. */
  #own(item: MediaView): NoteContent {
    const { name, wide } = shownOf(item), state = item.captionStatus?.label ?? '', id = item.entryId!;
    return { id: `mine-${id}`, title: name, line: this.#refused[id] ?? states[state] ?? 'On its way', art: wide, actions: state === 'Pending' ? [{ text: `Cancel ${name}`, icon: 'close', tone: 'danger', run: this.#answer(id, 'cancel') }] : undefined };
  }
  #server(news: number): NoteContent {
    return { id: 'server', icon: 'server', title: 'Backstage', line: this.watching === undefined || this.watching === null ? undefined : this.watching ? `${this.watching} watching now` : 'Nobody’s watching', news: news || undefined, open: this.leads.backstage };
  }
  /** What always stands first: the party you are in, any you are asked to, and the way Backstage for whoever looks after the server. */
  pinned = (news = 0): NoteContent[] => [...this.rooms.toSorted((one, other) => Number(other.joined) - Number(one.joined)).map((room) => this.#party(room)), ...(this.can().admin ? [this.#server(news)] : [])];
  /** Whoever looks after the server answers requests, everyone else sees what became of their own. Both get the way to the rest. */
  notes = (): NoteContent[] => {
    const { requests, admin } = this.can(), { total, items } = this.asked;
    if (!requests) return [];
    const shown = items.filter(({ entryId }) => entryId && !this.#answered.includes(entryId)).slice(0, few), rest = total - shown.length;
    return [...shown.map((item) => (admin ? this.#wanted(item) : this.#own(item))), { id: 'requests', icon: 'ticket', title: admin ? 'Requests' : 'Your requests', line: admin ? (total ? (rest > 0 ? `${rest} more waiting` : undefined) : 'Nothing waits') : total ? (rest > 0 ? `${rest} more` : undefined) : 'Nothing asked for', open: this.leads.requests }];
  };
}
