// Which rows a genre or a theme is made of, out of what its titles are about. No questions in here.
import { bothOf, pageTopic, subtopicOf, topics } from '#lib/topics.js';
import type { TopicRow } from './model';

/** by hand: how many titles a row needs, and how many rows there are of the narrower ones and of what is about two things, for movies and shows and for any other kind */
const ENOUGH = 3, MOST = { narrower: 4, both: 6 }, FEW = { narrower: 2, both: 2 };
/** by hand: with more than this share of all there is, a row says nothing that the whole doesn't */
const WHOLE = .8;
/** by hand: this share of a row stands in none of the smaller ones, and how many times as many as there is room for are looked at */
const NEW = 1 / 3, SPARE = 2;
/** They say what form something has, not what it is about. */
const forms = new Set(['Fiction', 'TV movie']);

export type Liking = (ids: readonly string[], trait: string) => number;
/** `titles`: everything on the page, with the pages each is on for certain. `few`: for a kind that is not what the page is mostly about. */
export function topicRowsOf(page: string, titles: readonly { id: string; pages: readonly string[] }[], liking: Liking = () => 0, few = false): TopicRow[] {
  const own = pageTopic(page), trait = own?.trait ?? `genre:${page.toLowerCase()}`, name = own?.name ?? page;
  const inside = new Map<string, string[]>();
  for (const { id, pages } of titles) for (const one of pages) {
    const ids = inside.get(one);
    if (ids) ids.push(id); else inside.set(one, [id]);
  }
  const sure = new Set(inside.get(name)), all = topics.flatMap((topic) => {
    if (topic.trait === trait || forms.has(topic.name) || subtopicOf(trait, topic.trait)) return [];
    // What is found in a wider one has its rows there, and anywhere else the wider one stands for it.
    if (topic.searchAs && topic.searchAs !== name && topic.searchAs !== own?.searchAs) return [];
    const narrower = subtopicOf(topic.trait, trait);
    // Two themes together say too little by themselves. A theme goes with a genre, and a genre with either.
    if (!narrower && !trait.startsWith('genre:') && !topic.trait.startsWith('genre:')) return [];
    const ids = (inside.get(topic.name) ?? []).filter((id) => narrower || sure.has(id));
    return ids.length >= ENOUGH && ids.length <= titles.length * WHOLE ? [{ topic, narrower, ids, liked: liking(ids, topic.trait) }] : [];
  });
  // What two are called together is the same row as the two together, and that has the titles nobody gave the name to as well.
  const called = new Set(all.flatMap(({ topic, narrower }) => (narrower ? [] : bothOf(name, topic.name)?.trait ?? [])));
  const most = few ? FEW : MOST, ranked = all.filter(({ topic }) => !called.has(topic.trait)).sort((a, b) => b.liked - a.liked || b.ids.length - a.ids.length || a.topic.name.localeCompare(b.topic.name));
  // Of two rows with the same titles the one that says more about them stays, which is the smaller one. The narrower ones and the genres cut a page in two different ways, so neither takes the place of the other.
  const kept = [true, false].flatMap((narrower) => {
    const many = narrower ? most.narrower : most.both, had = new Set<string>();
    return ranked.filter((one) => one.narrower === narrower).slice(0, many * SPARE).sort((a, b) => a.ids.length - b.ids.length).filter(({ ids }) => {
      const is = ids.filter((id) => !had.has(id)).length >= ids.length * NEW;
      if (is) for (const id of ids) had.add(id);
      return is;
    }).sort((a, b) => ranked.indexOf(a) - ranked.indexOf(b)).slice(0, many);
  });
  return ranked.filter((one) => kept.includes(one)).map(({ topic, narrower }) => (narrower ? { genre: topic.name } : { genre: topic.name, also: name }));
}
