// What you did on this page: what you felt, answered and said, and what you want to see of it. Kept for as long as the page is open.
import { and, faces, posts, signsOf, when, wordsOf, type Post } from './feed';
import type { ChatLine, Featured } from '../../coastal';
import { wideOf } from './pool';

export const only = [{ id: 'all', label: 'Everything' }, { id: 'said', label: 'What they said' }, { id: 'stars', label: 'What they rated' }] as const;
export type Only = (typeof only)[number]['id'];

export class Told {
  only = $state<Only>('all');
  /** One friend, or everyone. */
  who = $state<string>();
  #felt = $state.raw<Record<string, string>>({});
  #answers = $state.raw<Record<string, ChatLine[]>>({});
  #yours = $state.raw<Post[]>([]);
  readonly posts = $derived([...this.#yours, ...posts].filter((post) => (this.only === 'said' ? post.says : this.only === 'stars' ? post.stars : true) && (!this.who || post.who.includes(this.who))));
  readonly narrowed = $derived(this.only !== 'all' || !!this.who);
  readonly days = $derived([...Map.groupBy(this.posts, ({ days }) => days)].map(([days, all]) => ({ days, all })));
  felt = (post: Post) => this.#felt[post.id];
  feel = (post: Post, sign: string) => { this.#felt = { ...this.#felt, [post.id]: this.#felt[post.id] === sign ? '' : sign }; };
  signs = (post: Post) => signsOf(post, this.#felt[post.id]);
  many = (post: Post) => this.signs(post)?.reduce((sum, { count }) => sum + count, 0) ?? 0;
  answer = (post: Post, text: string) => { const before = this.#answers[post.id] ?? []; this.#answers = { ...this.#answers, [post.id]: [...before, { id: `you ${before.length}`, text }] }; };
  answers = (post: Post): ChatLine[] => [...(post.replies ?? []).map(([who, text], i) => ({ id: `${i}`, text, from: faces(who)[0] })), ...(this.#answers[post.id] ?? [])];
  say = (post: Post) => { this.#yours = [post, ...this.#yours]; };
  yours = (id: string) => this.#yours.filter(({ title }) => title.id === id);
}
/** What they said about it, or what they did, as the large words on its picture. Who it was stands over them. */
export const featured = (post: Post): Featured => ({ id: post.id, name: wordsOf(post) ? `“${wordsOf(post)}”` : `${and(post.who)} ${post.did[0]!.toLowerCase()}${post.did.slice(1)}`, face: faces(...post.who)[0], art: post.title.large ?? wideOf(post.title), tint: post.title.tint ?? undefined, facts: [wordsOf(post) && and(post.who), post.title.name, post.stars && `${post.stars} stars`, when(post)].filter(Boolean) as string[], note: post.after ? `What they said opens after ${post.after}` : undefined });
