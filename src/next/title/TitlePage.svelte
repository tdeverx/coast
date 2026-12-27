<!--
  The page of a film or a series, bare bones. The top is the only place that tells you something: choose an episode
  further down and it comes up there, with what you can do. Friends, cast, trailers and the rest come later, and leave no gap.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Button, Hero, Page, Section, Segmented, Text, Waiting, screen, type Featured } from 'coastal';
  import { ApiError, api } from '#lib/ui/client.js';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import type { MediaView } from '#lib/ui/types.js';
  import { long } from '../card/badges';
  import { canOf } from '../card/menu/can';
  import { asking as asks } from '../requests/asking';
  import { changed } from '../card/menu/changed.svelte';
  import TitleMenu from '../card/menu/TitleMenu.svelte';
  import Title from '../card/Title.svelte';
  import NotYet from '../NotYet.svelte';
  import { plays } from '../plays.svelte';
  import { useBar } from '../search/bar.svelte';
  import { factsOf, heroOf, nameOf, shownOf } from '../titles';
  import { day, episodeNote, firstSeason, noteOf, placeOf, screened, seasonName, standsOn, type Detail } from './pages';
  let { id, onname }: { id: string; /** Hears what the page is about, for the name of the tab. */ onname?: (name: string) => void } = $props();
  const can = $derived(canOf(page.data)), revision = $derived(contentRevisionKey(page.data, ['tracking']));

  // The menu's button says where this lives.
  const bar = useBar();
  $effect(() => () => { bar.kind = undefined; });

  /** `other`: Coast knows it, and it is not something to watch. `gone`: there is no such title. */
  let detail = $state.raw<Detail>(), stage = $state<'loading' | 'ready' | 'other' | 'gone' | 'failed'>('loading');
  let season = $state(''), chosen: string | undefined = $state(), whole = $state<Page>();
  /** The episodes of each season that was looked at. */
  let episodes = $state.raw<Record<string, MediaView[] | 'failed'>>({});
  let asking: AbortController | undefined;
  const read = (what: string, signal: AbortSignal) => api<Detail | { reading: { kind: string } }>(`media/${what}`, undefined, 'GET', { signal });
  /** `quiet`: something changed, so what is shown stays until the new answer is there. */
  async function load(quiet = false) {
    asking?.abort();
    const mine = asking = new AbortController(), { signal } = mine;
    if (!quiet) { stage = 'loading'; detail = undefined; episodes = {}; chosen = undefined; season = ''; }
    try {
      let answer = await read(id, signal);
      bar.kind = 'item' in answer ? answer.item.kind : answer.reading.kind;
      if ('reading' in answer || !screened(answer.item.kind)) { stage = 'other'; return; }
      const at = standsOn(answer);
      if (at.id !== answer.item.id) answer = await read(at.id, signal);
      if ('reading' in answer) { stage = 'other'; return; }
      detail = answer; stage = 'ready';
      onname?.(nameOf(answer.item));
      if (!quiet) { season = firstSeason(answer, at.season)?.mediaId ?? ''; chosen = at.episode; }
      else episodes = {};
      if (answer.item.kind === 'season') episodes = { [answer.item.id]: answer.episodes };
    } catch (cause) {
      if (signal.aborted) return;
      if (!quiet) stage = cause instanceof ApiError && (cause.status === 404 || cause.status === 400) ? 'gone' : 'failed';
    }
  }
  $effect(() => { void id; untrack(() => void load()); return () => asking?.abort(); });
  let seen: string | undefined;
  $effect(() => { const now = revision; untrack(() => { if (seen !== undefined && seen !== now && stage === 'ready') void load(true); seen = now; }); });
  // A season's episodes are asked for when it is looked at.
  $effect(() => {
    const which = season;
    if (!which || untrack(() => episodes[which])) return;
    const going = new AbortController();
    void read(which, going.signal).then((answer) => { if (!('reading' in answer)) episodes = { ...episodes, [which]: answer.episodes }; }, () => { if (!going.signal.aborted) episodes = { ...episodes, [which]: 'failed' }; });
    return () => going.abort();
  });

  const item = $derived(detail?.item), seasons = $derived(detail?.seasons ?? []), many = $derived(seasons.filter(({ seasonNumber }) => seasonNumber > 0).length > 1);
  const listed = $derived(episodes[season]), list = $derived(Array.isArray(listed) ? listed : []);
  const episode = $derived(chosen ? Object.values(episodes).flatMap((all) => (Array.isArray(all) ? all : [])).find(({ id: one }) => one === chosen) : undefined);
  const choose = (which: string) => { chosen = chosen === which ? undefined : which; whole?.top(); };
  const plain = $derived.by((): Featured | undefined => {
    if (!item) return undefined;
    const one = heroOf(item), [kind, year, ...rest] = one.facts ?? [], count = seasons.filter(({ seasonNumber }) => seasonNumber > 0).length;
    return count ? { ...one, facts: [kind, year, `${count} season${count > 1 ? 's' : ''}`, ...rest].filter((fact): fact is string => !!fact) } : one;
  });
  const lead = $derived.by((): Featured | undefined => {
    if (!plain || !detail || !item) return undefined;
    if (!episode) return { ...plain, note: noteOf(detail) };
    const out = episode.releaseDate ?? episode.firstAiredAt;
    return {
      id: episode.id, name: episode.title, art: episode.backdrop ?? plain.art, path: [item.title, placeOf(episode, many).toLowerCase()].filter(Boolean).join(', '), story: episode.overview ?? undefined,
      facts: [out ? day(new Date(out)) : '', episode.runtimeMinutes ? long(episode.runtimeMinutes) : ''].filter(Boolean), note: episodeNote(episode),
    };
  });
  /** What the buttons are about, and what plays: the episode that was chosen, else where you go on, else the title itself. */
  const about = $derived(episode ?? item), goes = $derived(episode ?? detail?.next ?? undefined);
  const facts = $derived(about ? { ...factsOf(about), ...changed.of(about.id) } : {});
  const halfway = $derived(!!goes && !!factsOf(goes).left);
  const play = () => { if (goes && item) void plays.media(goes.id, { continuationId: goes.id === item.id ? undefined : item.id }); };
</script>

{#snippet actions(it: Featured)}
  {#if about && item}
    {#key about.id}
      <TitleMenu title={shownOf(about)} now={facts} {can} ahead={!about.available && can.request}>
        {#snippet children(menu, behind, request, screenOf)}
          {#if goes && can.play && !facts.comes}<Button material="clear" icon="play" label={halfway ? 'Resume' : 'Play'} onclick={play} />
          {:else if facts.comes && screenOf}<Button material="clear" icon="bell" label="Tell me" pressed={screenOf.active.watchlist} whenOn={{ icon: 'check', label: 'You will hear' }} disabled={screenOf.working} onclick={() => screenOf.keep('watchlist')} />
          {:else if behind.request && !about.available}<Button material="clear" icon="download" label={facts.request === 'asked' ? 'Requested' : facts.request === 'coming' ? 'On its way' : 'Request'} onclick={request ?? (() => asks.open(about.id))} />{/if}
          {#if screenOf}
            {#if episode}<Button bare material="none" icon="check" label="Mark as watched" pressed={screenOf.active.watched} whenOn={{ icon: 'checkCircle', label: 'Watched' }} disabled={screenOf.working || !!facts.comes} onclick={() => (screenOf.active.watched ? screenOf.unwatched() : screenOf.watched('now'))} />
            {:else}<Button bare material="none" icon="bookmark" label="Keep for later" pressed={screenOf.active.watchlist} whenOn={{ label: 'Kept for later' }} disabled={screenOf.working} onclick={() => screenOf.keep('watchlist')} />{/if}
            <Button bare material="none" icon="heart" label="Like" pressed={screenOf.active.favourite} whenOn={{ label: 'Liked' }} disabled={screenOf.working} onclick={() => screenOf.keep('favourite')} />
          {/if}
          {#if menu}<Button bare material="none" icon="more" label="More" {menu} />{/if}
          {#if it.id !== item.id}<Button bare material="none" icon="close" label={`Back to ${nameOf(item)}`} onclick={() => (chosen = undefined)} />{/if}
        {/snippet}
      </TitleMenu>
    {/key}
  {/if}
{/snippet}
{#snippet hero()}
  {#if lead}<Hero full={!seasons.length && !detail?.members.length} titles={[lead]} {actions} />
  {:else if stage === 'loading'}<Hero full titles={[{ id: 'loading', name: '', sky: 'dusk' }]}>{#snippet actions()}<Waiting as="buttons" />{/snippet}</Hero>
  {:else}
    <Hero full titles={[{ id: stage, name: stage === 'gone' ? 'This title isn’t here' : 'This page can’t be reached', story: stage === 'gone' ? 'It may have been removed, or the link is not right.' : 'Coast did not answer. Try again in a moment.', sky: 'dusk' }]}>
      {#snippet actions()}
        {#if stage === 'failed'}<Button material="clear" icon="refresh" label="Try again" onclick={() => load()} />{/if}
        <Button material="clear" icon="home" label="For You" href="/for-you" />
      {/snippet}
    </Hero>
  {/if}
{/snippet}
{#snippet choices()}<Segmented label="Season" arrows={seasons.length > 6} options={seasons.map(({ mediaId, seasonNumber }) => ({ value: mediaId, label: seasonName(seasonNumber) }))} bind:value={season} />{/snippet}
{#snippet waiting()}{#if listed === 'failed'}<Text>These episodes can’t be reached.</Text>{:else if listed}<Text>No episodes in this season yet.</Text>{:else}<Waiting shape="wide" caption />{/if}{/snippet}

{#if stage === 'other'}<NotYet />
{:else}
  <Page {hero} bind:this={whole}>
    {#if stage === 'ready' && item}
      {#if seasons.length}
        <Section title="Episodes" shown={season} at={Math.max(0, list.findIndex(({ id: one }) => one === detail?.next?.id))} end={seasons.length > 1 ? choices : undefined} instead={list.length ? undefined : waiting}>
          {#snippet children(which)}
            {#each (Array.isArray(episodes[which]) ? episodes[which] : []) as one (one.id)}
              <Title guide wide caption here={chosen === one.id} title={{ ...shownOf(one), line: one.episodeNumber !== undefined && one.episodeNumber !== null ? `Episode ${one.episodeNumber}` : undefined }} onopen={() => choose(one.id)} />
            {/each}
          {/snippet}
        </Section>
      {:else if detail?.members.length}
        <Section title="In this collection">{#each detail.members as one (one.id)}<Title title={shownOf(one)} />{/each}</Section>
      {/if}
      <!-- The top has no room for it on a narrow screen. It is about whatever stands up there. -->
      {#if screen.narrow && lead?.story}<Section title="Story" list><Text as="p" role="read">{lead.story}</Text></Section>{/if}
    {/if}
  </Page>
{/if}
