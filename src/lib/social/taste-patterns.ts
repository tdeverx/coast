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

/** `traits` belongs to one title and is shared by all its topics, until a second title of the story joins. */
type FamilyVote = {sum:number; count:number; traits:ReadonlySet<string>};
/** What the stories with a topic and one more thing in common were rated. Every part can be taken away again. */
type Group = {families:number; disliked:number; unsure:number; stars:number; utility:number};
type Topic = {votes:Map<string, FamilyVote>; families:number; liked:number; stars:number; groups:Map<string, Group>};

function count(name: string, topic: Topic, {sum, count, traits}: FamilyVote, sign = 1, building = false) {
  const stars = sum / count;
  topic.families += sign;
  topic.stars += sign * stars;
  if (stars >= 4) topic.liked += sign;
  for (const other of traits) {
    if (other === name) continue;
    let group = topic.groups.get(other);
    if (!group) {
      if (!building) continue;
      topic.groups.set(other, group = {families:0, disliked:0, unsure:0, stars:0, utility:0});
    }
    group.families += sign;
    if (stars < 4) group.disliked += sign;
    if (stars < 4.5) group.unsure += sign;
    group.stars += sign * stars;
    group.utility += sign * ratingUtility(stars);
  }
}

/** The matches of what goes together well with this topic. */
function judge(name: string, {groups, families, liked, stars}: Topic, among: Iterable<string>, result: TastePatterns) {
  if (liked < 2) return;
  let comparisons: number | undefined;
  for (const other of among) {
    const group = groups.get(other);
    if (!group || group.families < 2 || group.disliked) continue;
    // Compare this combination with other examples of the same subject.
    // If they always coincide, learn the joint evidence only. There is
    // no basis for a negative inference about either part on its own.
    const remaining = families - group.families;
    if (!remaining) {
      // Two inseparable subject labels may be synonyms. Neither tells
      // us when to make an exception to the other.
      if (subject(other) || group.unsure) continue;
    } else {
      if (remaining < 2 || stars - group.stars >= 3 * remaining) continue;
      if (comparisons === undefined) {
        comparisons = 0;
        for (const one of groups.values()) if (one.families >= 2 && one.families < families) comparisons++;
      }
      if (chance(families, liked, group.families, comparisons) > .05) continue;
    }
    (result[name] ??= {})[other] = {score:Math.round((50 + group.utility) / (1 + group.families)), families:group.families};
  }
}

/** What someone rated, by topic. Count one vote per story. The combination
 * and the parent must use the same vote even when a sequel had a different team. */
export class PatternEvidence {
  #topics = new Map<string, Topic>();
  #families = new Map<string, (Evidence & {set:ReadonlySet<string>})[]>();

  constructor(rows: readonly Evidence[]) {
    for (const one of rows) {
      const row = {...one, set:new Set(one.traits)}, family = row.family ?? row.id, known = this.#families.get(family);
      if (known) known.push(row);
      else this.#families.set(family, [row]);
      for (const name of row.set) {
        if (!subject(name)) continue;
        let topic = this.#topics.get(name);
        if (!topic) this.#topics.set(name, topic = {votes:new Map(), families:0, liked:0, stars:0, groups:new Map()});
        add(topic.votes, family, row);
      }
    }
    for (const [name, topic] of this.#topics) {
      for (const vote of topic.votes.values()) count(name, topic, vote, 1, true);
      // One story is no pattern, and leaving stories out never adds to it.
      for (const [other, group] of topic.groups) if (group.families < 2) topic.groups.delete(other);
    }
  }

  fit(): TastePatterns | undefined {
    const result: TastePatterns = {};
    for (const [name, topic] of this.#topics) judge(name, topic, topic.groups.keys(), result);
    if (Object.keys(result).length) return result;
  }

  /** The best combination among these traits as if the rows in `left` had never been rated. */
  without(traits: readonly string[], left: ReadonlySet<string>) {
    const touched = [...this.#families].filter(([, rows]) => rows.some(row => left.has(row.id))), result: TastePatterns = {};
    for (const name of traits) {
      const topic = this.#topics.get(name);
      if (!topic) continue;
      const rest = new Map<string, FamilyVote>();
      for (const [family, rows] of touched) for (const row of rows)
        if (!left.has(row.id) && row.set.has(name)) add(rest, family, row);
      const gone = touched.flatMap(([family]) => topic.votes.get(family) ?? []);
      for (const vote of gone) count(name, topic, vote, -1);
      for (const vote of rest.values()) count(name, topic, vote);
      judge(name, topic, traits, result);
      for (const vote of rest.values()) count(name, topic, vote, -1);
      for (const vote of gone) count(name, topic, vote);
    }
    return favouritePattern(result, traits);
  }
}

function add(votes: Map<string, FamilyVote>, family: string, {stars, set}: Pick<Evidence, 'stars'> & {set:ReadonlySet<string>}) {
  const vote = votes.get(family);
  if (!vote) votes.set(family, {sum:stars, count:1, traits:set});
  else votes.set(family, {sum:vote.sum + stars, count:vote.count + 1, traits:new Set([...vote.traits, ...set])});
}

export const fitPatterns = (rows: readonly Evidence[]) => new PatternEvidence(rows).fit();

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
