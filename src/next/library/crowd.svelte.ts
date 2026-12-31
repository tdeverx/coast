// Everyone in what someone can play, or in one title: how many there are in each group, and whoever is about to be seen. It outlives the page, so going back finds it as it was.
import { api, ApiError } from '#lib/ui/client.js';
import { creditRoles } from '#lib/media/credits.js';
import type { CreditedPeople } from '#lib/media/details.js';
import { CROWD, type CrowdAnswer, type Crowded } from '#lib/screen-pages.js';
import type { MediaView } from '#lib/ui/types.js';
import { keep, kept as had } from '../page/kept';
import { groupsOf, type Group } from './people';
import { kept } from './shelf.svelte';

export type Face = { id: number; name: string; art?: string; /** Who they play in it, or what they did. */ line?: string };
type Answer = { groups: Group[]; /** From the one that was asked for on, in the order of the groups. */ people: Face[]; item?: MediaView };
export class Crowd {
  groups = $state.raw<Group[]>();
  /** The title they are in, where it is one. */
  item = $state.raw<MediaView>();
  failed = $state(false);
  /** There is no such title, or not for whoever looks. */
  gone = $state(false);
  /** By where in all of them they begin, `CROWD` at a time. */
  #people = $state.raw<ReadonlyMap<number, Face[]>>(new Map());
  /** How many of each group are there. */
  #shown = $state.raw<Record<string, number>>({});
  readonly heights = new Map<string, number>();
  #asked = new Set<number>();
  #gone = new AbortController();
  constructor(readonly read: (from: number, signal: AbortSignal) => Promise<Answer>) {}
  #put(from: number, people: Face[], had: ReadonlyMap<number, Face[]> = this.#people) { const all = new Map(had); for (let at = 0; at < people.length; at += CROWD) all.set(from + at, people.slice(at, at + CROWD)); this.#people = all; }
  #end = ({ key, from, many }: Group) => from + Math.min(many, this.#shown[key] ?? CROWD);
  /** Whoever of it is there, up to the first who is not. */
  near = (group: Group): Face[] => {
    const all: Face[] = [], end = this.#end(group);
    for (let i = group.from; i < end; i += 1) { const one = this.#people.get(i - i % CROWD)?.[i % CROWD]; if (!one) break; all.push(one); }
    return all;
  };
  /** How many of what belongs there now are still on their way. */
  coming = (group: Group) => this.#end(group) - group.from - this.near(group).length;
  /** It came near, so whoever is not there yet is asked for. */
  comes = (group: Group) => { for (let at = group.from - group.from % CROWD; at < this.#end(group); at += CROWD) if (!this.#people.has(at) && !this.#asked.has(at)) void this.#ask(at); };
  /** The next of a group, once those before are there. */
  further = (group: Group) => { const many = this.near(group).length; return many < group.many && many === this.#end(group) - group.from ? () => { this.#shown = { ...this.#shown, [group.key]: many + CROWD }; } : undefined; };
  async #ask(from: number) {
    this.#asked.add(from);
    try { this.#put(from, (await this.read(from, this.#gone.signal)).people); } catch { /* It is asked for again once it comes near again. */ } finally { this.#asked.delete(from); }
  }
  async load() {
    this.failed = this.gone = false;
    try {
      const { groups, people, item } = await this.read(0, this.#gone.signal), same = JSON.stringify(groups) === JSON.stringify(this.groups);
      this.#put(0, people, same ? this.#people : new Map());
      if (!same) this.groups = groups;
      this.item = item;
    } catch (cause) { if (!this.#gone.signal.aborted) { this.failed = true; this.gone = cause instanceof ApiError && [400, 403, 404].includes(cause.status); } }
  }
  stop() { this.#gone.abort(); }
}

export const everyoneOf = (said: Crowded, who: string) => kept(`people ${Object.values(said).join(' ')}`, who, () => new Crowd(async (from, signal) => {
  const { groups, people } = await api<CrowdAnswer>(`library/people?${new URLSearchParams({ ...said, from: String(from), zone: Intl.DateTimeFormat().resolvedOptions().timeZone })}`, undefined, 'GET', { signal });
  return { groups: groupsOf(groups, said.order), people };
}));
const lineOf = (does: string) => { const { preview, remaining } = creditRoles(does); return [preview, remaining && `and ${remaining} more`].filter(Boolean).join(' ') || undefined; };
/** Everyone in one title and everyone who made it. Its own page asks the same, so whoever comes from there finds them at once. */
export const inTitle = (id: string, part: Crowded['who'], who: string) => kept(`people in ${id} ${part}`, who, () => new Crowd(async (_, signal) => {
  type Everyone = CreditedPeople & { item: MediaView };
  const path = `media/${encodeURIComponent(id)}/cast`, answer = had<Everyone>(path) ?? await api<Everyone>(path, undefined, 'GET', { signal });
  keep(path, answer);
  const parts = ([['Cast', 'cast'], ['Crew', 'crew']] as const).filter(([, key]) => !part || part === key).map(([mark, key]) => ({ mark, people: answer[key] })).filter(({ people }) => people.length);
  let from = 0;
  return {
    item: answer.item, people: parts.flatMap(({ people }) => people.map(({ id, name, portrait, character }) => ({ id, name, art: portrait, line: lineOf(character) }))),
    groups: parts.map(({ mark, people }) => { const group = { key: mark, mark, short: mark, from, many: people.length }; from += people.length; return group; }),
  };
}));
