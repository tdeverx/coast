<!--
  The page of a book or a comic. The top is about the one you came for, and another of its series comes up there when you press it.
  Its series stands in the order to read it, with where you are. The bar at the foot goes along the same.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { Button, Cell, Cells, Hero, Page, Section, screen } from 'coastal';
  import type { ReadingCredit } from '#lib/reading/model.js';
  import type { RunAnswer } from '#lib/reading/pages.js';
  import { readingFacts, type ReadingDetailData } from '#lib/reading/presentation.js';
  import { change } from '#lib/ui/client.js';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import type { Known } from '../card/known.svelte';
  import { canOf } from '../card/menu/can';
  import { changed } from '../card/menu/changed.svelte';
  import WorkMarks from '../card/menu/WorkMarks.svelte';
  import Title from '../card/Title.svelte';
  import { useAlong } from '../foot.svelte';
  import { wholeLine } from '../title/lines';
  import { Asked } from '../makers/asked.svelte';
  import { told } from '../notes/told';
  import { picturesOf } from '../pictures';
  import { plays } from '../plays.svelte';
  import Friends from '../title/Friends.svelte';
  import type { AudiobookAnswer } from '#lib/audiobooks/model.js';
  import Chapters from '../listening/Chapters.svelte';
  import { hearing, heardTo, listens } from '../listening/words';
  import { shownOf } from '../titles';
  import { begun, cardFrom, issueName, placeIn, reachedIn, readingHero, runLine, type Reads } from './words';
  let { detail, known }: { detail: ReadingDetailData; known: Known } = $props();
  const id = $derived(detail.item.id), kind = $derived(detail.item.kind), can = $derived(canOf(page.data)), revision = $derived(contentRevisionKey(page.data, ['tracking']));
  const around = $derived.by(() => { const path = `reading/${id}/run`; return untrack(() => new Asked<RunAnswer>(path)); }), credits = $derived.by(() => { const path = `reading/${id}/credits`; return untrack(() => new Asked<ReadingCredit[]>(path)); });
  $effect(() => { const mine = around; void revision; untrack(() => void mine.load(mine.stage === 'ready')); return mine.stop; });
  $effect(() => { const mine = credits; untrack(() => void mine.load()); return mine.stop; });
  // The same book to listen to. Another of the series brings its own.
  const sound = $derived.by(() => { const path = kind === 'book' ? `audiobooks/of/${top.id}` : ''; return untrack(() => (path ? new Asked<{ audiobook?: AudiobookAnswer }>(path) : undefined)); });
  $effect(() => { const mine = sound; void revision; untrack(() => void mine?.load(mine.stage === 'ready')); return () => mine?.stop(); });
  const heard = $derived(sound?.answer?.audiobook), on = $derived(heard && plays.ears?.heard(heard.id));
  // A wrong pair is wrong for everyone here, so only who runs Coast takes it apart. The audiobook then has its own page, to choose the right one.
  let busy = $state(false);
  async function apart({ id }: AudiobookAnswer) {
    busy = true;
    try { await change(`audiobooks/${id}/book`, { externalId: null }); await goto(`/audiobooks/${id}`); }
    catch (cause) { told.failed('That audiobook', cause); }
    finally { busy = false; }
  }
  let whole = $state<Page>(), row = $state<Section>(), chosen = $state<string>(), looked = $state<string>();

  const run = $derived(around.answer?.run), issues = $derived(run?.issues ?? []), more = $derived(around.answer?.more ?? []);
  const own = $derived<Reads>({ id, card: cardFrom(detail, issues.find((one) => one.id === id)?.card), number: detail.item.issueNumber ?? issues.find((one) => one.id === id)?.number, year: detail.item.publishedYear ?? undefined, story: detail.item.overview ?? undefined, pages: detail.item.pageCount ?? detail.progress?.totalPages ?? undefined, by: detail.item.authors });
  const top = $derived(issues.find((one) => one.id === chosen) ?? own), card = $derived(top.card), thing = $derived(shownOf(card).thing);
  const written = $derived(readingHero(kind, top.id === id ? own : { ...top, by: own.by }, run && { name: run.name, all: issues.length, read: issues.filter(({ card }) => card.watched).length }));
  const hero = $derived(heard ? { ...written, facts: [...(written.facts ?? []), hearing(heard)], note: [begun(card) || card.watched ? written.note : undefined, heardTo(heard)].filter(Boolean).join(' · ') || undefined } : written);
  const reads = $derived(can.play && card.available), label = $derived(card.watched ? 'Read again' : begun(card) ? 'Read on' : 'Read');
  /** A phone has room for the words of one. That is the one someone is in the middle of. */
  const ears = $derived(!!heard && can.play && (!!on || (heard.at > 0 && !begun(card))));
  const here = $derived(issues.findIndex((one) => one.id === top.id)), begins = $derived(Math.max(0, issues.findIndex((one) => one.id === id) - 1)); // by hand: with the one before it, to see where you came from
  const choose = (which: string) => { chosen = which === id ? undefined : which; looked = which; whole?.top(); };
  const social = $derived(known.social[top.id]);
  $effect(() => known.show([top.id, ...more.map((one) => one.id)]));

  const facts = $derived([...(credits.answer?.length && kind === 'comic' ? [...Map.groupBy(credits.answer, ({ role }) => role)].map(([role, all]) => ({ label: role.charAt(0).toUpperCase() + role.slice(1), value: all.map(({ name }) => name).join(', ') })) : []), ...readingFacts(detail.item).filter(({ label }) => !(label === 'Subjects' || label === 'Series' || label === 'Issue'))]);
  useAlong(() => {
    // A single book has the same bar: how far someone is in it.
    if (!run) { const { trackingProgress: far } = card, whole = far?.unit === 'percent' ? 100 : far?.total ?? own.pages ?? 0; return whole ? wholeLine({ id, name: detail.item.title, one: far?.unit === 'percent' ? 'percent' : 'page', at: card.watched ? whole : far?.value ?? 0, length: whole, play: reads ? label : undefined, onplay: reads ? () => plays.read({ workId: card.workId ?? top.id }) : undefined }) : undefined; }
    const look = issues.findIndex((one) => one.id === looked);
    return runLine({ id, name: run.name, kind, issues, look: look < 0 || look === Math.floor(reachedIn(issues)) ? undefined : look, onlook: (to) => { looked = issues[to]?.id; row?.show(to); } });
  });
</script>

{#snippet actions()}
  {#if reads}<Button material="clear" icon="book" {label} bare={screen.narrow && ears} onclick={() => plays.read({ workId: card.workId ?? top.id })} />{/if}
  {#if heard && can.play}<Button material="clear" icon={on === 'now' ? 'pause' : 'headphones'} label={on === 'now' ? 'Pause' : listens(heard)} bare={screen.narrow && reads && !ears} onclick={() => (on ? plays.ears?.flip() : plays.listen(heard))} />{/if}
  {#if thing}{#key thing.id}<WorkMarks {thing} stars={card.watched && !screen.narrow} />{/key}{/if}
  {#if chosen}<Button bare material="none" icon="close" label={`Back to ${detail.item.title}`} onclick={() => (chosen = undefined)} />{/if}
{/snippet}
{#snippet lead()}<Hero full={!run && !more.length && around.stage !== 'loading'} titles={[hero]} {actions} />{/snippet}

<Page hero={lead} bind:this={whole}>
  {#if run}
    <Section title="In order" bind:this={row} at={begins} steps>
      {#each issues as one, i (one.id)}{@const shown = shownOf(one.card)}<Title guide here={i === here && !!chosen} title={{ ...shown, name: issueName(kind, one, run.name), line: placeIn(issues, i), facts: { ...shown.facts, ...changed.of(one.id) } }} onpoint={(is) => { if (is) looked = one.id; }} onopen={() => choose(one.id)} />{/each}
    </Section>
  {/if}
  {#if heard}<Chapters book={heard} can={can.play} />{/if}
  <Friends of={social} art={picturesOf(card, false)[0]} quiet={!card.watched} />
  {#if more.length}<Section title={kind === 'book' ? 'When this one is done' : 'More to read'} steps>{#each more as one (one.id)}<Title title={shownOf(one)} {known} />{/each}</Section>{/if}
  {#if facts.length}<Section title="About" list><Cells label="Details">{#each facts as { label, value } (label)}<Cell {label} line={value} long />{/each}{#if heard && page.data.user?.role === 'admin'}<Cell icon="headphones" label="The audiobook is another book" line="Takes it off this page, for everyone here" disabled={busy} onclick={() => heard && apart(heard)} />{/if}</Cells></Section>{/if}
</Page>
