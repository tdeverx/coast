<!-- The sidebar's first page. Header, then the party: a bar while it is an invite; in it, everyone's heads with the bar and See more below. Then the sidebar as usual. -->
<script lang="ts">
  import Head from '../demo/hub/Head.svelte'; import MusicCell from '../demo/hub/MusicCell.svelte'; import Waiting from '../demo/hub/Waiting.svelte'; import Yours from '../demo/hub/Yours.svelte';
  import Group from '../sidebar/parts/Group.svelte'; import PersonRow from '../sidebar/parts/PersonRow.svelte'; import NewsRow from '../sidebar/parts/NewsRow.svelte'; import MiniWeek from '../sidebar/parts/MiniWeek.svelte'; import Plate from '../shared/Plate.svelte'; import Icon from '../../components/internal/Icon.svelte'; import { useMoves } from '../../system/feel';
  import Cell from './Cell.svelte'; import Planned from './Planned.svelte'; import Circles from './Circles.svelte'; import { useParty } from './party.svelte';
  let { bare, mini }: { bare: boolean; /** Only the party, for the panel beside the strip. */ mini: boolean } = $props(); const party = useParty(), moves = useMoves();
  // Whoever is in the party with you is up there already.
  const apart = (f: { id: string }) => !party.joined || !party.here.includes(f.id);
</script>
<Head />
{#if party.on}<div class="party"><div class="heads" class:open={party.joined} class:many={party.everyone.length > 9}>{#if party.joined}<div class="circles" in:moves.arrive={{ y: 24 }} out:moves.pop><Circles /></div>{/if}</div>
  <Cell {bare} />
  {#if party.joined}<div class="more" in:moves.arrive={{ i: 1, y: 24 }} out:moves.fold><Plate radius="24px" label="See more of the party" onclick={e => party.see(e)}><div class="line"><strong>See more</strong><Icon name="right" /></div></Plate></div>{/if}</div>{/if}
{#if !mini}<div class="rest" in:moves.arrive={{ y: 24 }}>{#if party.music && !party.joined}<MusicCell />{/if}{#if party.going}<div out:moves.fold><Planned /></div>{/if}<Waiting />
<Group title="Friends" count={party.online.filter(apart).length} i={1}><div class="stack">{#each party.friends.filter(apart) as person (person.id)}<PersonRow {person} ring={false} />{/each}</div></Group>
<Group title="Activity" i={2}><div class="stack">{#each party.news.slice(0, 2) as item (item.id)}<NewsRow {item} />{/each}</div></Group><Group title="Your week" i={3}><MiniWeek /></Group><Group title="Yours" i={4}><Yours /></Group></div>{/if}
<style>
  .rest { display: grid; gap: var(--group-gap); min-width: 0; } .rest > :global(*) { min-width: 0; } 
  .stack { display: grid; gap: var(--hub-gap); } .party { min-width: 0; } .more { padding-top: var(--hub-gap); } .line { display: flex; align-items: center; justify-content: space-between; height: var(--row); padding-inline: 16px; } .line strong { font: var(--title); } .line :global(svg) { width: 16px; height: 16px; opacity: .7; }
  .heads { position: relative; height: 0; margin-inline: calc(-1 * var(--hub-gutter)); transition: height var(--move); } .heads.open { height: 348px; } .heads.open.many { height: 484px; } .circles { position: absolute; inset: 0 0 16px; }
</style>
