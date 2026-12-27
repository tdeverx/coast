<!--
  The page of a film or a series. The top is the only place that tells you something: choose an episode or a trailer
  further down and it comes up there, with what you can do. What comes later than the rest, or not at all, leaves no gap.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Button, Card, Cell, Cells, Hero, Page, Rating, Section, Segmented, Strip, Swap, Text, Waiting, screen, waits, type Featured, type Part } from 'coastal';
  import { ApiError, api } from '#lib/ui/client.js';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import type { MediaInsights } from '#lib/media/details.js';
  import type { MediaView } from '#lib/ui/types.js';
  import { long } from '../card/badges';
  import { canOf } from '../card/menu/can';
  import { changed } from '../card/menu/changed.svelte';
  import TitleMenu from '../card/menu/TitleMenu.svelte';
  import Title from '../card/Title.svelte';
  import { clipsOf, cropOf, type Clip } from '../card/trailers';
  import NotYet from '../NotYet.svelte';
  import { cardOf, picturesOf } from '../pictures';
  import { plays } from '../plays.svelte';
  import { useBar } from '../search/bar.svelte';
  import { factsOf, heroOf, nameOf, shownOf } from '../titles';
  import { detailsOf, peopleOf, reviewsOf, scoresOf } from './about';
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
  /** Which of those are as Coast has them now. After a change they stay on the screen until they were read again. */
  const fresh = new Set<string>();
  let round = $state(0);
  /** The episode of each season that is wide. It begins with the one you are in the middle of. */
  let opened = $state.raw<Record<string, string | undefined>>({});
  function arrived(which: string, list: MediaView[]) {
    fresh.add(which);
    if (!(which in opened)) opened = { ...opened, [which]: list.find((one) => one.id === chosen)?.id ?? list.find((one) => one.id === detail?.next?.id && !!factsOf(one).left)?.id };
    episodes = { ...episodes, [which]: list };
  }
  let asking: AbortController | undefined;
  const read = (what: string, signal: AbortSignal) => api<Detail | { reading: { kind: string } }>(`media/${what}`, undefined, 'GET', { signal });
  /** `quiet`: something changed, so what is shown stays until the new answer is there. */
  async function load(quiet = false) {
    asking?.abort();
    const mine = asking = new AbortController(), { signal } = mine;
    if (!quiet) { stage = 'loading'; detail = undefined; episodes = {}; opened = {}; chosen = undefined; season = ''; fresh.clear(); }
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
      else { fresh.clear(); round += 1; }
      if (answer.item.kind === 'season') arrived(answer.item.id, answer.episodes);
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
    void round;
    if (!which || fresh.has(which)) return;
    const going = new AbortController();
    void read(which, going.signal).then((answer) => { if (!('reading' in answer) && !going.signal.aborted) arrived(which, answer.episodes); }, () => { if (!going.signal.aborted && !Array.isArray(episodes[which])) episodes = { ...episodes, [which]: 'failed' }; });
    return () => going.abort();
  });

  // What others know about it, and its trailers, come after the page itself.
  let tmdb = $state.raw<MediaInsights | null>(), trakt = $state.raw<MediaInsights | null>(), clips = $state.raw<Clip[]>([]);
  const known = $derived(detail && (detail.item.kind === 'movie' || detail.item.kind === 'show') ? detail.item.id : undefined), playable = $derived(!!detail?.item.available && can.play);
  $effect(() => {
    const which = known;
    tmdb = trakt = undefined;
    if (!which) return;
    const going = new AbortController(), { signal } = going;
    const ask = (source: string) => api<MediaInsights | null>(`media/${which}/insights?source=${source}`, undefined, 'GET', { signal });
    ask('tmdb').then((answer) => { if (!signal.aborted) tmdb = answer; }, () => {});
    ask('trakt').then((answer) => { if (!signal.aborted) trakt = answer; }, () => {});
    return () => going.abort();
  });
  $effect(() => {
    const which = known;
    let here = true;
    clips = [];
    if (which && playable) clipsOf(which).then((all) => { if (here) clips = all; }, () => {});
    return () => { here = false; };
  });

  const item = $derived(detail?.item), seasons = $derived(detail?.seasons ?? []), many = $derived(seasons.filter(({ seasonNumber }) => seasonNumber > 0).length > 1);
  const listed = $derived(episodes[season]), list = $derived(Array.isArray(listed) ? listed : []);
  const episode = $derived(chosen ? Object.values(episodes).flatMap((all) => (Array.isArray(all) ? all : [])).find(({ id: one }) => one === chosen) : undefined);
  const clip = $derived(clips.find((one) => one.id === chosen));
  /** Which part of each trailer is film, once that is known. */
  let parts = $state.raw<Record<string, { part?: Part }>>({});
  const measure = (one: Clip) => { if (!parts[one.id]) void cropOf(one).then((part) => { parts = { ...parts, [one.id]: { part } }; }); };
  const show = (one: Clip) => { measure(one); choose(one.id); };
  /** Not begun yet, so its picture says nothing before you ask for it, and pointing at it is not asking. */
  const sealed = (one: MediaView) => { const now = { ...factsOf(one), ...changed.of(one.id) }; return !now.watched && !now.left; };
  const widen = (which: string, one: string) => { opened = { ...opened, [which]: one }; };
  /** Pressed, so all of it has to be in view, and a narrow screen may have room for only part of it where it stands. */
  let row = $state<Section>();
  const press = (which: string, one: string, at: number) => { widen(which, one); setTimeout(() => { if (season === which && opened[which] === one) row?.show(at); }, waits.settles); };
  const choose = (which: string) => { chosen = chosen === which ? undefined : which; whole?.top(); };
  const plain = $derived.by((): Featured | undefined => {
    if (!item) return undefined;
    const one = heroOf(item), [kind, year, ...rest] = one.facts ?? [], count = seasons.filter(({ seasonNumber }) => seasonNumber > 0).length;
    return count ? { ...one, facts: [kind, year, `${count} season${count > 1 ? 's' : ''}`, ...rest].filter((fact): fact is string => !!fact) } : one;
  });
  const lead = $derived.by((): Featured | undefined => {
    if (!plain || !detail || !item) return undefined;
    if (clip) return { ...plain, id: `${item.id}-${clip.id}`, art: [clip.picture, ...(typeof plain.art === 'string' ? [plain.art] : plain.art ?? [])], note: clip.name, trailer: { src: clip.url, part: parts[clip.id]?.part, wait: !parts[clip.id] } };
    if (!episode) return { ...plain, note: noteOf(detail) };
    const out = episode.releaseDate ?? episode.firstAiredAt;
    return {
      id: episode.id, name: episode.title, art: episode.backdrop ?? plain.art, path: [item.title, placeOf(episode, many).toLowerCase()].filter(Boolean).join(', '), story: episode.overview ?? undefined,
      facts: [out ? day(new Date(out)) : '', episode.runtimeMinutes ? long(episode.runtimeMinutes) : ''].filter(Boolean), note: episodeNote(episode),
    };
  });
  /** What the buttons are about, and what plays: the episode that was chosen, else where you go on, else the title itself. */
  const about = $derived(episode ?? item), goes = $derived(episode ?? detail?.next ?? undefined);
  const people = $derived(detail ? peopleOf(detail, tmdb?.crew) : []), scores = $derived(scoresOf(tmdb, trakt)), reviews = $derived(reviewsOf(tmdb, trakt)), details = $derived(detail && known ? detailsOf(detail, tmdb) : []);
  const own = $derived(item ? { ...factsOf(item), ...changed.of(item.id) } : {});
  const facts = $derived(about ? { ...factsOf(about), ...changed.of(about.id) } : {});
  const halfway = $derived(!!goes && !!factsOf(goes).left);
  const play = () => { if (goes && item) void plays.media(goes.id, { continuationId: goes.id === item.id ? undefined : item.id }); };
</script>

{#snippet actions(it: Featured)}
  {#if about && item}
    {#key about.id}
      <TitleMenu title={shownOf(about)} now={facts} {can} ahead={!about.available && can.request}>
        {#snippet children(menu, behind, _, screenOf)}
          {#if goes && can.play && !facts.comes}<Button material="clear" icon="play" label={halfway ? 'Resume' : 'Play'} onclick={play} />
          {:else if facts.comes && screenOf}<Button material="clear" icon="bell" label="Tell me" pressed={screenOf.active.watchlist} whenOn={{ icon: 'check', label: 'You will hear' }} disabled={screenOf.working} onclick={() => screenOf.keep('watchlist')} />
          {:else if behind.request && !about.available}<Button material="clear" icon="download" label={facts.request === 'asked' ? 'Requested' : facts.request === 'coming' ? 'On its way' : 'Request'} menu={behind.request} />{/if}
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
  {#if lead}<Hero full={!seasons.length && !detail?.members.length && !people.length} titles={[lead]} hold={clip ? 0 : undefined} {actions} />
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
{#snippet said()}{#each reviews as { id: one, by, says, value, href } (one)}<Cell label={by} line={says} long {value} {href} away />{/each}{/snippet}
{#snippet choices()}<Segmented label="Season" arrows={seasons.length > 6} options={seasons.map(({ mediaId, seasonNumber }) => ({ value: mediaId, label: seasonName(seasonNumber) }))} bind:value={season} />{/snippet}
{#snippet waiting()}{#if listed === 'failed'}<Text>These episodes can’t be reached.</Text>{:else if listed}<Text>No episodes in this season yet.</Text>{:else}<Waiting shape="wide" caption />{/if}{/snippet}

{#if stage === 'other'}<NotYet />
{:else}
  <Page {hero} bind:this={whole}>
    {#if stage === 'ready' && item}
      {#if seasons.length}
        <Section title="Episodes" bind:this={row} shown={season} at={Math.max(0, list.findIndex(({ id: one }) => one === detail?.next?.id))} end={seasons.length > 1 ? choices : undefined} instead={list.length ? undefined : waiting}>
          {#snippet children(which)}
            {#each (Array.isArray(episodes[which]) ? episodes[which] : []) as one, at (one.id)}
              {@const shown = shownOf(one)}
              {@const wide = opened[which] === one.id}
              {@const number = one.episodeNumber ?? undefined}
              <!-- All of a season side by side. What is narrow says its number, and whether you have seen it. -->
              <Strip name={shown.name} line={number === undefined ? undefined : `Episode ${number}`} short={number === undefined ? undefined : String(number)} art={shown.wides} open={wide} sealed={sealed(one)}>
                {#snippet children(picture)}<Title guide wide slim={!wide} {picture} here={wide && chosen === one.id} title={shown} onpoint={(is) => { if (is && !sealed(one)) widen(which, one.id); }} onopen={() => { if (wide) choose(one.id); else press(which, one.id, at); }} />{/snippet}
              </Strip>
            {/each}
          {/snippet}
        </Section>
      {:else if detail?.members.length}
        <Section title="In this collection">{#each detail.members as one (one.id)}<Title title={shownOf(one)} />{/each}</Section>
      {/if}
      <!-- The top has no room for it on a narrow screen. It is about whatever stands up there. -->
      {#if screen.narrow && lead?.story}<Section title="Story" list><Swap id={lead.id} what={lead.story}>{#snippet children(story)}<Text as="p" role="read">{story}</Text>{/snippet}</Swap></Section>{/if}
      {#if people.length}<Section title="Cast and crew">{#each people as { id: one, name, as, art } (one)}<Card shape="circle" caption {name} line={as || undefined} art={art && cardOf(art)} href={`/people/${one}`} />{/each}</Section>{/if}
      {#if clips.length}
        <Section title="Trailers">
          {#each clips as one (one.id)}
            <Card shape="wide" caption name={one.name} art={[`${one.picture}&size=card`, ...picturesOf(item, true)]} badges={chosen === one.id ? [{ id: 'here', icon: 'eye', bare: true, label: 'Shown at the top' }] : []} corners={{ 'top-right': ['here'] }} action={{ icon: 'play', label: `Play ${one.name}`, onclick: () => show(one) }} onpoint={(is) => { if (is) measure(one); }} onclick={() => show(one)} />
          {/each}
        </Section>
      {/if}
      {#if known && (can.use && !own.comes || scores.length || details.length)}
        <Section title="About" list>
          {#if can.use && !own.comes || scores.length || reviews.length}
            <Cells label="Ratings">
              {#if !own.comes}<TitleMenu title={shownOf(item)} now={own} {can}>{#snippet children(_menu, _behind, _request, it)}{#if it}<Cell icon="star" label="You"><Rating value={own.rating ?? 0} disabled={it.working} onchange={(rating) => it.rate(rating || null)} /></Cell>{/if}{/snippet}</TitleMenu>{/if}
              {#each scores as { from, value, href } (from)}<Cell icon="globe" label={from} {value} {href} away />{/each}
              {#if reviews.length}<Cell icon="chat" label="Reviews" value={String(reviews.length)} details={said} />{/if}
            </Cells>
          {/if}
          {#if details.length}<Cells label="Details">{#each details as { icon, label, value } (label)}<Cell {icon} {label} {value} />{/each}</Cells>{/if}
        </Section>
      {/if}
    {/if}
  </Page>
{/if}
