// What the page of a book, a comic or a game has that Coast doesn't have yet: what is known of it outside, and the way to add it. From then on it has a page like any other, and whoever comes back here goes there. No looks in here.
import { untrack } from 'svelte';
import { goto } from '$app/navigation';
import { lengthsOf } from '#lib/games/pages.js';
import { gameCard, gameFacts, type GameMetadata } from '#lib/games/presentation.js';
import { readingCard, readingFacts, readingHref, readingProviderLabel, type ReadingDetailData } from '#lib/reading/presentation.js';
import { change } from '#lib/ui/client.js';
import type { Featured } from 'coastal';
import { resolveTopics } from '#lib/topics.js';
import { detailsWithTopics } from './facts';
import { gameHero, takesIn } from '../games/words';
import { Asked } from '../makers/asked.svelte';
import { told } from '../notes/told';
import { readingHero } from '../reading/words';
import type { Acts, Fill, Line, Spec } from './sheet';

/** What Coast's server answers for an address like that. */
type Answer = { kind: 'reading'; data: ReadingDetailData } | { kind: 'remote-game'; data: { item: GameMetadata & { externalId: string }; instanceId: string } };
type Seen = {
  id: string; name: string; what: 'book' | 'comic' | 'game'; topics: string[]; top: Featured; story?: string; facts: { label: string; value?: string | number }[]; link?: { label: string; href: string };
  /** How long a game takes. */
  takes?: Line[];
  /** Coast has it by now, and there its page is. */
  now?: string;
  /** What Coast is told to add it, and where it stands then. */
  add: { path: string; body: Record<string, string> }; at: (id: string) => string;
};
function seen(answer: Answer, href: string): Seen {
  if (answer.kind === 'reading') {
    const { item, kind, remote } = answer.data, card = readingCard(item, href, undefined, false);
    return {
      id: item.id, name: item.title, what: kind, story: item.overview ?? undefined, topics: item.topics ?? [], facts: readingFacts(item), link: { label: readingProviderLabel(item.provider), href: item.sourceUrl },
      top: readingHero(kind, { id: item.id, card, number: item.issueNumber ?? undefined, year: item.publishedYear ?? undefined, story: item.overview ?? undefined, pages: item.pageCount ?? undefined, by: item.authors, topics: item.topics }),
      now: remote ? undefined : readingHref(item), add: { path: 'reading/import', body: { kind, externalId: item.externalId } }, at: (id) => `/media/${id}`,
    };
  }
  const { item, instanceId } = answer.data, card = gameCard({ ...item, id: item.externalId }, href, false), lengths = lengthsOf(item.catalogueFacts?.timeToBeat), facts = gameFacts(item).map(({ label, value }) => ({ label, value }));
  const extra = item.catalogueFacts?.enrichment;
  const topics = resolveTopics({ genres: item.genres, tags: [...extra?.keywords ?? [], ...extra?.themes ?? []] }).map(topic => topic.name);
  return {
    id: card.id, name: item.title, what: 'game', topics, story: item.overview ?? undefined, facts, takes: takesIn({ lengths }),
    top: gameHero({ id: card.id, name: item.title, card, story: item.overview ?? undefined, year: card.year ?? undefined, by: item.developers, genres: topics, facts: [], takes: lengths.extras, lengths, minutes: 0, days: 0, longest: 0, finished: false, prizes: [], cast: [], versions: [], alike: [] }),
    add: { path: 'games/import', body: { instanceId, externalId: item.externalId } }, at: (id) => `/games/${id}`,
  };
}

/** `href`: its address in Coast, which says where it is known. */
export const outside = (href: string, what: string): Fill => () => {
  const asked = new Asked<Answer>(`media/details?${new URLSearchParams({ href })}`);
  $effect(() => { untrack(() => void asked.load()); return asked.stop; });
  const it = $derived(asked.answer && seen(asked.answer, href));
  let busy = $state(false);
  $effect(() => { if (it?.now) void goto(it.now, { replaceState: true }); });
  async function add() {
    if (!it || busy) return;
    busy = true;
    try { const { id } = await change<{ id: string }>(it.add.path, it.add.body); await goto(it.at(id), { replaceState: true }); }
    catch (cause) { told.failed(it.name, cause, add); } finally { busy = false; }
  }
  const rows = $derived.by((): Spec[] => (it && !it.now ? [...(it.takes?.length ? [{ key: 'takes', name: 'How long it takes', as: 'lines' as const, groups: [{ label: 'How long it takes', lines: it.takes }] }] : []), { key: 'about', as: 'about', id: it.id, story: it.story, details: detailsWithTopics(it.facts, it.topics, true) }] : []));
  return {
    get name() { return it?.name; }, get lives() { return it?.what; },
    get waits() { return it && !it.now ? undefined : { stage: asked.stage === 'ready' ? 'loading' as const : asked.stage, what, again: () => void asked.load() }; },
    get top() { return it && !it.now ? [it.top] : undefined; },
    acts: (): Acts => (it && !it.now ? { main: [{ icon: 'plus', label: `Add ${it.what}`, busy, onclick: () => void add() }], links: it.link && [it.link] } : {}),
    get rows() { return rows; },
  };
};
