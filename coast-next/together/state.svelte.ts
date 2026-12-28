// What someone did here themselves: who they joined, what they said, thought, felt and answered, what the one chat is for right now, and how they made the top of their page look. Kept for as long as the page is open. No looks in here.
import { getContext, setContext } from 'svelte';
import type { ChatLine } from '../../coastal';
import { YOU, faceOf, nameOf, placeOf, type Did, type Review, type Said, type Thing } from './data';

/** How the top of someone's page looks. They pick it, and it stays as it is. */
export type Look = { as: 'picture' | 'wall' | 'glow'; /** Which of their favourites stands behind them. */ art: number; story: string; since: boolean; friends: boolean; now: boolean };

export class Company {
  #joined = $state.raw<string[]>([]);
  #felt = $state.raw<Record<string, string>>({});
  #answers = $state.raw<Record<string, ChatLine[]>>({});
  /** What you wrote since the chat was last pointed at something. */
  #mine = $state.raw<ChatLine[]>([]);
  /** What you said since the page opened, the newest first. */
  said = $state.raw<Said[]>([]);
  /** What you think of things, said since the page opened. */
  reviewed = $state.raw<Review[]>([]);
  /** What the chat is for right now: an answer to something said, something to say at your place in a thing, or what you think of all of it. */
  talk = $state.raw<Said>(); about = $state.raw<Thing>(); reviewing = $state.raw<Thing>();
  /** It goes to this one friend, as something you sent. */
  to = $state<string>();
  /** The chat has its line to write in. */
  open = $state(false);
  /** In the sidebar: the top of your page, or who to send something to. */
  editing = $state(false); sending = $state.raw<Thing>();
  /** You just finished something, and Coast asks what you thought. Gone once you said it. */
  asks = $state(true);
  /** What you sent, and to whom. */
  gone = $state.raw<{ thing: Thing; to: string[] }[]>([]);
  look = $state<Look>({ as: 'picture', art: 0, story: '', since: true, friends: true, now: true });
  readonly beside = $derived(this.editing || !!this.sending);
  readonly target = $derived(this.talk ?? this.about ?? this.reviewing);
  /** What stands in the empty line. */
  readonly hint = $derived(this.talk ? (this.talk.who[0] === YOU ? 'Add to it' : `Answer ${this.talk.who[0]}`) : this.reviewing ? `What you think of ${nameOf(this.reviewing)}` : this.about && this.to ? `To ${this.to}, with ${nameOf(this.about)}` : this.about ? `About ${nameOf(this.about)}, at ${placeOf(this.about).toLowerCase()}` : undefined);
  joined = (name: string) => this.#joined.includes(name);
  join = (name: string) => { this.#joined = this.joined(name) ? this.#joined.filter((one) => one !== name) : [...this.#joined, name]; };
  feel = (id: string, sign: string) => { this.#felt = { ...this.#felt, [id]: this.#felt[id] === sign ? '' : sign }; };
  felt = (id: string) => this.#felt[id];
  /** What others felt about it, and you. */
  signs = (one: Did): ChatLine['signs'] => { const key = keyOf(one), mine = this.#felt[key], all = ('felt' in one ? (one as Said).felt ?? [] : []).map(([sign, who]) => ({ sign, count: who.length + Number(mine === sign), by: [...who.map((name) => faceOf(name)), ...(mine === sign ? [undefined] : [])] })); return [...all, ...(mine && !all.some(({ sign }) => sign === mine) ? [{ sign: mine, count: 1, by: [undefined] }] : [])]; };
  /** Something said, as the message it is everywhere. */
  line = (one: Said): ChatLine => ({ id: keyOf(one), text: one.says ?? `${one.stars} stars`, from: one.who[0] === YOU ? undefined : faceOf(one.who[0]!), signs: this.signs(one) });
  answer = (id: string, text: string) => { const had = this.#answers[id] ?? []; this.#answers = { ...this.#answers, [id]: [...had, { id: `${id} mine ${had.length}`, text }] }; };
  /** What was said to it: by friends, then by you. */
  answers = (one: Did): ChatLine[] => { const key = keyOf(one); return [...('answers' in one ? (one as Said).answers ?? [] : []).map(([who, text], i) => ({ id: `${key} theirs ${i}`, text, from: faceOf(who) })), ...(this.#answers[key] ?? [])].map((line) => ({ ...line, signs: this.#felt[line.id] ? [{ sign: this.#felt[line.id]!, count: 1, by: [undefined] }] : undefined })); };
  /** What stands over the line: what is answered and what was said to it, or what you just wrote. */
  readonly lines = $derived(this.talk ? [this.line(this.talk), ...this.answers(this.talk)] : this.#mine);
  say = (thing: Thing, where: string, says: string) => { this.said = [{ ...thing, key: `${YOU} ${thing.id} ${this.said.length}`, who: [YOU], days: 0, did: 'said something', where, says, clock: 'Just now', line: `“${says}”` }, ...this.said]; this.asks = false; };
  /** Your stars for it. With words, that is what you think of it, for your friends to read. */
  stars = (thing: Thing) => this.reviewed.find(({ id }) => id === thing.id)?.stars ?? 0;
  rate = (thing: Thing, stars?: number, says?: string) => { const had = this.reviewed.find(({ id }) => id === thing.id); this.reviewed = [{ ...thing, key: `review ${YOU} ${thing.id}`, who: [YOU], days: 0, did: 'reviewed it', where: 'All of it', clock: 'Just now', review: true, ...had, stars: stars ?? had?.stars ?? 0, says: says ?? had?.says, line: says ?? had?.says ?? '' }, ...this.reviewed.filter((one) => one !== had)]; };
  /** Points the chat at something and opens its line. */
  #point = (to: { talk?: Said; about?: Thing; reviewing?: Thing; to?: string }) => { this.talk = to.talk; this.about = to.about; this.reviewing = to.reviewing; this.to = to.to; this.#mine = []; this.sending = undefined; this.open = true; };
  answerTo = (talk: Said) => this.#point({ talk });
  comment = (about: Thing) => this.#point({ about });
  review = (reviewing: Thing) => this.#point({ reviewing });
  sendTo = (about: Thing, to: string) => this.#point({ about, to });
  /** What was written in the chat goes where the chat points. `here`: what the page is of, when it points at nothing. */
  send = (text: string, here?: Thing) => {
    if (this.talk) return this.answer(keyOf(this.talk), text);
    const thing = this.reviewing ?? this.about ?? here;
    if (!thing) return;
    this.#mine = [...this.#mine, { id: `mine ${thing.id} ${this.#mine.length}`, text }];
    if (this.reviewing) return this.rate(thing, undefined, text);
    if (this.to) this.gone = [...this.gone, { thing, to: [this.to] }];
    this.say(thing, this.to ? `Sent to ${this.to}` : placeOf(thing), text);
  };
  /** A reaction: to one line, to what is answered, or said like anything else. */
  react = (sign: string, line?: ChatLine, here?: Thing) => { if (line) this.feel(line.id, sign); else if (this.talk) this.feel(keyOf(this.talk), sign); else this.send(sign, here); };
  /** The chat points at nothing again. */
  rest = () => { this.talk = this.about = this.reviewing = undefined; this.to = undefined; this.#mine = []; };
  close = () => { this.editing = false; this.sending = undefined; };
}
export const keyOf = (one: Did) => ('key' in one ? (one as Said).key : `${one.who[0]} ${one.id}`);
const key = Symbol('company');
export const provideCompany = () => setContext(key, new Company());
export const useCompany = () => getContext<Company>(key);
