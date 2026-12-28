<!--
  The way round Coast, to click through. What stands where is the same on every page: the top left goes anywhere and holds what the page can be set to, the foot belongs to the page, and between them is only what the page is about.
  The sidebar has every page there is, and what of this can be set another way.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Cell, Cells, Chat, Dock, Edge, Frame, Hands, Pill, Segmented, Side, Stack, Swap, Switch, Text, screen, type ChatLine, type Held } from '../../coastal';
  import type { MediaView } from '../../src/lib/ui/types';
  import { movieLine, showLine } from '../../src/next/title/lines';
  import { allOf } from '../../src/next/title/seasons';
  import { opens } from '../card/opens';
  import Picking from '../card/Picking.svelte';
  import { friends } from '../friends/who';
  import { people } from '../hub/people';
  import * as pool from '../row-styles/pool';
  import Bar from './Bar.svelte';
  import { provideCore, type LibraryFoot } from './core.svelte';
  import Foot from './Foot.svelte';
  import { map } from './pages';
  import Place from './Place.svelte';

  const core = provideCore();
  opens.title = core.open;
  let wide = $state(0);
  const alone = $derived(screen.phone && core.searching), covered = $derived(screen.narrow && core.hub);

  /** The one media bar, on the page of a title. */
  const hands = new Hands();
  hands.there = true;
  let look = $state<number>();
  $effect(() => { void core.at; untrack(() => { look = undefined; }); });
  const scenes = pool.wides(0, 6).map((title, at) => ({ at: [0, 820, 1850, 3150, 4650, 6100][at]!, name: `Scene ${at + 1}`, picture: pool.wideOf(title) }));
  const view = (id: string, more: Partial<MediaView>): MediaView => ({ id, title: id, kind: 'episode', available: true, watched: false, watchlist: false, favourite: false, collected: false, dropped: false, rating: null, progress: 0, duration: 2500, playCount: 0, ...more });
  const episodes = allOf(pool.seasons.flatMap((season, s) => season.episodes.map((episode, i) => { const n = s * 6 + i; return view(`episode ${n}`, { title: episode.name, seasonNumber: s + 1, episodeNumber: i + 1, watched: n < 7, progress: n === 7 ? 1000 : 0, backdrop: episode.art }); })), []);
  const onlook = (to?: number) => { look = to; }, onplay = () => {};
  const line = $derived.by((): Held | undefined => {
    const { title } = core;
    if (!title) return;
    const does = { id: title.id, name: title.name, onplay };
    return { ...(title.kind === 'show' ? showLine({ ...does, all: episodes, at: 7.4, look, label: 'Resume', onlook }) : movieLine({ ...does, scenes, here: 2900, length: 6840, look, onlook })), hands, onstop: () => {} };
  });
  let lines = $state.raw<ChatLine[]>([]), number = 0;
  const say = (text: string) => { lines = [...lines, { id: `mine ${++number}`, text }]; };
  $effect(() => { if (!core.party) return void (lines = []); const timer = setTimeout(() => { lines = [{ id: 'first', text: 'Shall we start at nine?', from: { name: friends[0]!.name, art: friends[0]!.art } }]; }, 900); return () => clearTimeout(timer); });
  /** In a party the chat steps aside for what belongs to the page: to the side, or on a phone over it. */
  const footed = $derived(!core.title && !['for-you', 'later', 'genres'].includes(core.at.page));
  const over = 60; // by hand: one control and what stands between two
</script>

<svelte:window onhashchange={core.hear} onkeydown={(event) => { if (event.key === 'Escape' && core.hub) core.hub = false; }} />

{#snippet content()}<Swap id={`${core.at.page} ${core.at.title ?? ''}`} what={core.at}>{#snippet children(at)}<Place {at} />{/snippet}</Swap>{/snippet}
{#snippet bar()}<Dock at="top" shown={!covered} whole={alone} leave={wide}>{#snippet beside(room)}<Bar {room} />{/snippet}</Dock><Foot />{/snippet}
{#snippet pill()}<Pill you={{ name: people[0]!.name, art: people[0]!.face }} label="Every page, and what can be set" pressed={core.hub} onclick={() => (core.hub = !core.hub)} bind:width={wide} shown={!alone && !(screen.phone && core.menu)} />{/snippet}
{#snippet blur()}<Edge at="right" shade shown={core.hub} />{/snippet}
{#snippet hub()}<Side label="Every page, and what can be set" open={core.hub} onclose={() => (core.hub = false)}><Stack>
  <Stack gap="nest"><Text role="title">Foot of Movies and Shows</Text>
    <Segmented label="Foot of Movies and Shows" options={[{ value: 'order', label: 'Order' }, { value: 'types', label: 'Types' }, { value: 'sentence', label: 'Sentence' }]} bind:value={() => core.foot, (to) => { core.foot = to as LibraryFoot; if (!core.isLibrary) core.go({ page: 'movies' }); }} />
  </Stack>
  <Stack gap="nest"><Text role="title">Try it another way</Text>
    <Cells>
      <Cell icon="menu" label="Menu says where you are"><Switch label="Menu says where you are" bind:on={core.says} /></Cell>
      <Cell icon="party" label="In a party"><Switch label="In a party" bind:on={core.party} /></Cell>
    </Cells>
  </Stack>
  {#each map as { name, all } (name)}<Stack gap="nest"><Text role="title">{name}</Text><Cells>{#each all as { name, icon, foot, to } (name)}
    <Cell {icon} label={name} line={foot} pressed={to && core.at.page === to} disabled={!to} onclick={to ? () => (to === 'title' ? core.open(pool.one('zootopia').id) : core.go({ page: to })) : undefined} />
  {/each}</Cells></Stack>{/each}
</Stack></Side>{/snippet}
{#snippet player()}<Chat {lines} player={line} alone={!core.party} at={footed && !screen.phone ? 'right' : 'middle'} above={footed && screen.phone ? over : 0} aside={core.hub} shown={(core.party || !!line) && !alone && !covered && !core.picks.on} onsend={say} onreact={say} ongone={() => {}} />{/snippet}
{#snippet toast()}<Picking picks={core.picks} />{/snippet}

<Frame {content} {bar} {blur} {hub} {pill} {player} {toast} />
