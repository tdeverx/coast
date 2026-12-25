// Who your friends are and what each is on, in the order they are shown. Follows Coast: someone can be watching, reading or playing,
// be around, or be away for longer. That someone who is Open can be joined without an invite is not in Coast yet.
import type { ComponentProps } from 'svelte';
import type { NoteContent, Avatar } from '../../coastal';
import type { Going } from '../hub-rows/going.svelte';
import { asker } from '../settings/ask.svelte';
import { statuses } from '../settings/list.svelte';
import { friends, signs, type Friend } from './who';

export type Known = Friend & { status?: ComponentProps<typeof Avatar>['status']; /** What they are on, or how they are, as a row. */ note: NoteContent };

/** More than this and the rest waits behind one row. */
const most = 6;
/** On something comes first, then who is around, then who is not. Whoever can be joined leads. */
const order = ({ how, doing }: Friend) => (how === 'offline' ? 9 : (doing ? 0 : 4) + ['open', 'online', 'away', 'busy'].indexOf(how));

export class Friends {
  #list = $state.raw(friends);
  #gone = $state.raw<Known>();
  /** Asked to be your friend, and no answer yet. */
  asked = $state.raw<string[]>([]);
  readonly all = $derived.by(() => this.#list.toSorted((one, other) => order(one) - order(other)).map((friend): Known => {
    const status = statuses.find(({ value }) => value === friend.how);
    return { ...friend, status, note: this.#note(friend, status) };
  }));
  /** Everyone who is not offline. */
  readonly around = $derived(this.all.filter(({ how }) => how !== 'offline'));
  /** The first of them, and the way to everyone. */
  readonly rows = $derived.by((): NoteContent[] => {
    const shown = this.around.slice(0, most), rest = this.all.length - shown.length;
    return [...shown.map(({ note }) => note), { id: 'everyone', icon: 'friends', title: rest ? 'Everyone else' : 'All friends', line: rest ? `${rest} more` : this.all.length ? undefined : 'Nobody yet', open: () => this.meet() }];
  });

  /** `meet` opens the page of one of them, or without an id the page with everyone. */
  constructor(private going: Going, private meet: (id?: string) => void) {}
  /** One who was just removed is still known, for the page that leaves. */
  of = (id: string) => this.all.find((friend) => friend.id === id) ?? (this.#gone?.id === id ? this.#gone : undefined);
  /** You are in this one together. */
  with = ({ name, doing }: Friend) => !!doing && this.going.inside?.film === doing.id && this.going.inside.with.includes(name);
  /** Straight in, when they are Open. Everyone else you ask. */
  join = (friend: Friend) => (friend.how === 'open' && friend.doing?.medium === 'watch' && !this.with(friend) ? () => this.going.along(friend.doing!.id, friend.name) : undefined);
  ask = (name: string) => { if (name && !this.asked.includes(name)) this.asked = [name, ...this.asked]; };
  /** Asks first. */
  remove = ({ id, name }: Friend, then: () => void) => { asker.now = { title: `Remove ${name}?`, message: `You and ${name} no longer see each other’s activity. You can ask again later.`, yes: 'Remove', danger: true, run: () => { this.#gone = this.of(id); then(); this.#list = this.#list.filter((friend) => friend.id !== id); } }; };

  #note(friend: Friend, status: Known['status']): NoteContent {
    const { id, name, art, doing, seen } = friend, join = this.join(friend);
    return { id: `friend-${id}`, title: name, line: doing ? (this.with(friend) ? `${doing.name}, with you` : doing.name) : seen ?? status?.label, art: doing?.art, faces: [{ name, art, status }],
      sign: doing && signs[doing.medium], actions: join && [{ text: 'Join', tone: 'success', run: join }], open: () => this.meet(id) };
  }
}
