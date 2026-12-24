<!-- The page of a title in its place in Coast, with everything round it, and a choice of cases at the foot. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Bar, Dock, Edge, Frame, Player, Segmented, Swap, screen } from '../../coastal';
  import { Hub } from '../hub/sidebar.svelte';
  import HubPill from '../hub/HubPill.svelte';
  import HubSide from '../hub/HubSide.svelte';
  import { Playback } from '../player/playback.svelte';
  import { Bar as Search, provideBar } from '../search/brain/bar.svelte';
  import { factsOf, title as known } from '../search/brain/library';
  import Place from '../search/Place.svelte';
  import SearchBar from '../search/SearchBar.svelte';
  import { alike, cases, pageOf } from './library';
  import TitlePage from './TitlePage.svelte';

  const asked = new URLSearchParams(location.search), first = cases[Number(asked.get('case') ?? 0)] ?? cases[0]!;
  /** Without what is only there to try things. */
  const clean = asked.has('clean');
  const search = new Search(), hub = new Hub(search.shared), playback = new Playback();
  provideBar(search);
  const alone = $derived(screen.phone && search.open);
  $effect(() => { if (search.open) hub.open = false; });
  $effect(() => () => { hub.stop(); playback.end(); });
  const go = (id: string) => { const title = pageOf(id)?.title ?? known(id) ?? alike(cases.at(-1)!.title).find((one) => one.id === id); if (title) search.go({ world: 'watch', page: title.name, title: id }); };
  untrack(() => go(first.title.id));
  const now = $derived.by(() => {
    const id = search.at.title, found = id ? pageOf(id) : undefined;
    if (found) return found;
    const title = id ? known(id) ?? alike(cases.at(-1)!.title).find((one) => one.id === id) : undefined;
    return title?.medium === 'watch' ? { title, page: { facts: factsOf(title) } } : undefined;
  });
  const seen = new Map<string, number>();
  const place = (id: string, seconds: number) => void seen.set(id, seconds);
  const keep = (id: string) => { search.later = search.later.includes(id) ? search.later.filter((one) => one !== id) : [...search.later, id]; };
  const play = ({ id, name, line, art = '', minutes = 90, left }: { id: string; name: string; line?: string; art?: string; minutes?: number; left?: number }) =>
    playback.start({ id, title: name, line, art, kind: 'film', at: left ? Math.max(0, minutes - left) * 60 : 0, length: minutes * 60 });
  let wide = $state(0), over = $state(false);
</script>

<svelte:window onkeydown={search.shortcut} />

{#snippet content()}
  <Swap id={[search.at.world, search.at.page, search.at.title].join(' ')} what={{ now, at: search.at }}>
    {#snippet children(it, here)}
      {#if it.now}<TitlePage {...it.now} alike={alike(it.now.title)} saved={(id) => search.later.includes(id)} owner={hub.me === 'morgan'} covered={search.open || !here} from={seen.get(it.now.title.id)} onplace={place} onsave={keep} onplay={play} onopen={go} />
      {:else}<Place at={it.at} later={search.later} covered={search.open || !here} from={(id) => seen.get(id)} onlater={keep} onplace={place} />{/if}
    {/snippet}
  </Swap>
{/snippet}
{#snippet bar()}<Bar shown={!hub.over && !over} leave={alone ? 0 : hub.open ? hub.rest : wide}>{#snippet start()}<SearchBar />{/snippet}</Bar>{/snippet}
{#snippet blur()}<Edge at="right" shade shown={hub.open} />{/snippet}
{#snippet side()}<HubSide {hub} first={playback.row} />{/snippet}
{#snippet pill()}
  <Player playing={playback.playing} shown={!hub.open && !alone} bind:width={wide} bind:over onplay={playback.flip} onskip={playback.skip} onstop={playback.stop} onseek={playback.seek}>
    <HubPill {hub} notes={hub.history.notes} onleave={hub.history.leave} shown={!alone} />
  </Player>
{/snippet}
{#snippet toast()}
  {#if !clean && !hub.open && !alone}<Dock at="bottom"><Segmented label="Which title" options={cases.map(({ name, title }) => ({ value: title.id, label: name }))} bind:value={() => search.at.title ?? '', go} /></Dock>{/if}
{/snippet}

<Frame {content} {bar} {blur} hub={side} {pill} {toast} />
