// What a page can begin with before Coast has answered: what the card said that someone pressed, and what was there the last time. The answer is asked for all the same, once and as ever,
// and takes its place without anything going away first. No looks in here.
import type { Shown } from '../titles';

/** by hand: so many answers, a few for each page someone was on, and so many cards they came past. The oldest go first */
const ANSWERS = 120, CARDS = 1500;
const put = <Value>(all: Map<string, Value>, key: string, value: Value, most: number) => { all.delete(key); all.set(key, value); if (all.size > most) all.delete(all.keys().next().value!); };

const answers = new Map<string, unknown>(), cards = new Map<string, Shown>();
/** By where it was asked for. */
export const kept = <Answer>(path: string) => answers.get(path) as Answer | undefined;
export const keep = (path: string, answer: unknown) => put(answers, path, answer, ANSWERS);
/** By the address of its page. */
export const cardAt = (path: string) => cards.get(path);
export const passed = (title: Shown) => put(cards, title.href, title, CARDS);
/** Someone else is here now, and may see something else. */
export const empty = () => { answers.clear(); cards.clear(); };
