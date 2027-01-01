import { topics, type Topic, type TopicKey } from './topics/words';

export { topics, type Topic, type TopicKey };
export type TopicInput = {
  genres?: readonly string[] | null;
  tags?: readonly string[] | null;
  /** An explicit metadata override takes precedence, even when it is empty. */
  manual?: boolean;
};
export type WorkTopic = Topic & { unsure?: true };

export const topicOf: ReadonlyMap<string, Topic> = new Map(topics.map(topic => [topic.trait, topic]));
const byWord = new Map(topics.flatMap(topic => topic.words.map(word => [word, topic] as const)));
const key = (name: string) => name.trim().toLowerCase();
const known = (name: string) => byWord.get(key(name))!;

/** A provider bucket describes alternatives. Only this title's own tags
 * can tell us which it means. The first name also opens the old URL. */
export const joined = [
  {
    words: ['sci-fi & fantasy', 'science fiction & fantasy', 'sci-fi and fantasy', 'science fiction and fantasy'],
    sides: [
      ['Science fiction', 'space travel', 'space opera', 'spaceship', 'aliens', 'alien invasion',
        'time travel', 'time machine', 'robots', 'android', 'cyberpunk', 'dystopian future', 'interstellar travel'],
      ['Fantasy', 'magic', 'witches', 'witchcraft', 'sorcery', 'wizard', 'dragons', 'elves', 'fairy tale',
        'fantasy world', 'mythical creature', 'enchanted forest'],
    ],
  },
  {
    words: ['action & adventure', 'action and adventure'],
    sides: [
      ['Action', 'martial arts', 'kung fu', 'gunfight', 'shootout', 'car chase', 'hand-to-hand combat'],
      ['Adventure', 'expedition', 'treasure hunt', 'quest', 'exploration', 'lost world'],
    ],
  },
  {
    words: ['war & politics', 'war and politics'],
    sides: [
      ['War', 'world war ii', 'world war i', 'wartime', 'battlefield', 'civil war', 'combat', 'trench warfare'],
      ['Politics', 'election', 'politician', 'political campaign', 'parliament', 'presidential election',
        'political corruption', 'political satire', 'political intrigue', 'government conspiracy'],
    ],
  },
] as const;

function wider(topic: Topic): Topic[] {
  return (topic.parents ?? []).flatMap(name => {
    const parent = known(name);
    return [parent, ...wider(parent)];
  });
}
const parents = new Map(topics.map(t => [t.trait, wider(t)]));
export const subtopicOf = (child: string, parent: string) =>
  parents.get(child as TopicKey)?.some(topic => topic.trait === parent) ?? false;
const sides = new Map(joined.flatMap(({ words, sides }) => {
  const choices = sides.map(([name, ...clues]) => {
    const topic = known(name);
    const evidence = new Set([name, ...clues].map(s => byWord.get(key(s))?.name ?? key(s)));
    return { topic, evidence, unsure: { ...topic, unsure: true as const } };
  });
  return words.map(word => [word as string, choices] as const);
}));

/** Reading an address is different from reading a title. An old joined
 * address has no title evidence and therefore always opens its first side. */
export const pageTopic = (word: string) => byWord.get(key(word)) ?? sides.get(key(word))?.[0]?.topic;
export const topicName = (word: string) => pageTopic(word)?.name ?? word.trim();
/** Only a manual genre can still carry the literal name of a provider bucket.
 * Keep its links distinct from old bookmarks with the same text. */
export const isBucket = (word: string) => sides.has(key(word));
export const topicAt = (word: string, params?: Pick<URLSearchParams, 'get'>) =>
  params?.get('exact') === '1' && isBucket(word) ? word.trim() : topicName(word);
export const topicPath = (word: string) => '/genres/' + encodeURIComponent(topicName(word));
export const labelPath = (label: string) => isBucket(label) ? '/genres/' + encodeURIComponent(label) + '?exact=1' : topicPath(label);

/** Never recast a statement about a whole joined label as an opinion of
 * one of its members. A person or studio can share a topic's name. */
export function canonicalTrait<T extends string>(trait: T): TopicKey | T {
  if (!trait.startsWith('genre:') && !trait.startsWith('tag:')) return trait;
  return byWord.get(key(trait.slice(trait.indexOf(':') + 1)))?.trait ?? trait;
}

const labels = new Map<string, Set<string>>();
for (const topic of topics) {
  for (const member of [topic, ...parents.get(topic.trait)!]) {
    if (!labels.has(member.trait)) labels.set(member.trait, new Set());
    for (const word of topic.words) labels.get(member.trait)!.add(word);
  }
}
/** Raw spellings to check while gathering candidates. A candidate still
 * needs a title-level decision before it can appear on a page. */
export const wordsFor = (trait: string) => [...(labels.get(trait) ?? [trait.slice(trait.indexOf(':') + 1)])];
/** What search offers for a topic: itself, or the wider one it is found in. */
export const searchName = (name: string) => byWord.get(key(name))?.searchAs ?? name;
/** Whether narrower ones are found in it, so it answers to far more than its own name. */
export const gathers = (name: string) => topics.some(({searchAs}) => searchAs === name);
export const searchWords = (name: string) => {
  const topic = byWord.get(key(name));
  if (!topic) return [];
  return [...topic.words, ...topics.flatMap(({words, searchAs}) => searchAs === topic.name ? words : []), ...joined.flatMap(({words, sides}) => sides[0][0] === topic.name ? words : [])];
};

export function joinedTopics(word: string, tags: readonly string[]): WorkTopic[] | undefined {
  const parts = sides.get(key(word));
  if (!parts) return;
  const clear = parts.filter(({evidence}) => tags.some(tag => {
    const raw = key(tag), topic = byWord.get(raw);
    return topic ? evidence.has(topic.name) || parents.get(topic.trait)!.some(t => evidence.has(t.name))
      : evidence.has(raw);
  }));
  return clear.length ? clear.map(p => p.topic) : parts.map(p => p.unsure);
}

function put(found: Map<TopicKey, WorkTopic>, topic: WorkTopic) {
  const old = found.get(topic.trait);
  if (!old || old.unsure && !topic.unsure) found.set(topic.trait, topic);
}

/** A genre is a public label in its own right. A tag must be known to
 * become a label. Unrecognised tags are still available to the learner. */
export function resolveTopics({genres, tags, manual}: TopicInput, includeTags = true): WorkTopic[] {
  const found = new Map<TopicKey, WorkTopic>();
  const collect = (text: string, genre: boolean) => {
    const word = key(text);
    if (!word) return;
    const exact = byWord.get(word);
    if (exact) {
      if (genre || exact.trait !== 'genre:fiction') put(found, exact);
      return;
    }
    const parts = genre && manual ? undefined : joinedTopics(word, tags ?? []);
    if (parts) for (const topic of parts) put(found, topic);
    else if (genre) put(found, {trait: `genre:${word}`, name: text.trim(), words: [word]});
  };
  for (const raw of genres ?? []) collect(raw, true);
  if (includeTags) for (const raw of tags ?? []) collect(raw, false);
  return [...found.values()];
}

/** The worker has already decided joined genres. Use the title's own
 * label for corrections, even if the wider page also includes it. */
export function featureTopic(dimension: string, name: string) {
  if (dimension === 'genres') return resolveTopics({genres:[name], manual:true})[0];
  if (dimension === 'themes' || dimension === 'tags') return resolveTopics({tags:[name]})[0];
}

export function featureLabel({dimension, name}: {dimension:string; name:string}) {
  return featureTopic(dimension, name)?.name ?? (dimension === 'themes' || dimension === 'tags' ? 'Other themes' : name);
}

/** The wider page also contains its narrower subjects. Going in the
 * opposite direction would make every comedy count as a dark comedy. */
export function pageTopics(input: TopicInput): WorkTopic[] {
  return includingParents(resolveTopics(input));
}

/** What two wide topics are called together, where that has a name and a page of its own. */
export const bothOf = (one: string, two: string) => topics.find(({ trait, parents }) => trait.startsWith('genre:') && parents?.length === 2
  && parents.includes(one) && parents.includes(two) && one !== two);

export function includingParents(topics: readonly WorkTopic[]): WorkTopic[] {
  const all = new Map<TopicKey, WorkTopic>();
  for (const topic of topics) {
    put(all, topic);
    for (const parent of parents.get(topic.trait) ?? []) put(all, parent);
  }
  return [...all.values()];
}
