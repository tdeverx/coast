import { ratingUtility } from './taste-selected-audience';

type Evidence = {id: string; family?: string; stars: number; traits: readonly string[]};
type Fit = {score: number; families: number};
export type TastePatterns = Record<string, Record<string, Fit>>;
const subject = (term: string) => term.startsWith('genre:') || term.startsWith('tag:');

// Chance of choosing only liked families, without replacement, from this
// viewer's ratings for the topic. Count the other patterns we also tried.
function chance(total: number, liked: number, count: number, comparisons: number) {
  let p = comparisons;
  for (let i = 0; i < count; i++) p *= (liked - i) / (total - i);
  return p;
}

type FamilyVote = {sum:number; count:number; others:Set<string>};

/** Count one vote per story. The combination and the parent must use the
 * same vote even when a sequel had a different team. Group one topic at
 * a time so a long list of one-off credits does not fill the profile. */
export function fitPatterns(rows: readonly Evidence[]): TastePatterns | undefined {
  const topics = new Map<string, Evidence[]>();
  for (const row of rows) for (const topic of row.traits) {
    if (!subject(topic)) continue;
    if (!topics.has(topic)) topics.set(topic, []);
    topics.get(topic)!.push(row);
  }
  const result: TastePatterns = {};
  for (const [topic, examples] of topics) {
    if (examples.length < 2) continue;
    const votes = new Map<string, FamilyVote>();
    for (const {id, family = id, stars, traits} of examples) {
      const vote = votes.get(family) ?? {sum:0, count:0, others:new Set<string>()};
      vote.sum += stars;
      vote.count++;
      for (const other of traits) if (other !== topic) vote.others.add(other);
      votes.set(family, vote);
    }
    const groups = new Map<string, number[]>();
    let liked = 0, total = 0;
    for (const {sum, count, others} of votes.values()) {
      const stars = sum / count;
      total += stars;
      if (stars >= 4) liked++;
      for (const other of others) {
        if (!groups.has(other)) groups.set(other, []);
        groups.get(other)!.push(stars);
      }
    }
    if (liked < 2) continue;
    const comparisons = [...groups.values()].filter(group => group.length >= 2 && group.length < votes.size).length;
    for (const [other, stars] of groups) {
      if (stars.length < 2 || stars.some(value => value < 4)) continue;
      // Compare this combination with other examples of the same subject.
      // If they always coincide, learn the joint evidence only. There is
      // no basis for a negative inference about either part on its own.
      const remaining = votes.size - stars.length;
      if (!remaining) {
        // Two inseparable subject labels may be synonyms. Neither tells
        // us when to make an exception to the other.
        if (subject(other) || stars.some(value => value < 4.5)) continue;
      } else {
        if (remaining < 2 || total - stars.reduce((s, v) => s + v, 0) >= 3 * remaining) continue;
        if (chance(votes.size, liked, stars.length, comparisons) > .05) continue;
      }
      const score = (50 + stars.reduce((s, value) => s + ratingUtility(value), 0)) / (1 + stars.length);
      (result[topic] ??= {})[other] = {score:Math.round(score), families:stars.length};
    }
  }
  if (Object.keys(result).length) return result;
}

/** Several overlapping labels can describe the same pattern. Use only one. */
export function favouritePattern(model: TastePatterns | undefined, traits: readonly string[]) {
  if (!model) return;
  let best: (Fit & {topic:string; other:string}) | undefined;
  for (const topic of traits) {
    const group = model[topic];
    if (!group) continue;
    for (const other of traits) {
      const fit = group[other];
      if (fit && (!best || fit.score > best.score)) best = {...fit, topic, other};
    }
  }
  return best;
}
