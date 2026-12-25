<!-- The sidebar's first page. Header, then the party's cell, always. Once you are in, everyone is under it, and then the sidebar as usual. -->
<script lang="ts">
  import Head from '../demo/hub/Head.svelte'; import MusicCell from '../demo/hub/MusicCell.svelte'; import Waiting from '../demo/hub/Waiting.svelte'; import Yours from '../demo/hub/Yours.svelte';
  import Group from '../sidebar/parts/Group.svelte'; import PersonRow from '../sidebar/parts/PersonRow.svelte'; import NewsRow from '../sidebar/parts/NewsRow.svelte'; import MiniWeek from '../sidebar/parts/MiniWeek.svelte'; import Button from '../../components/Button.svelte'; import { useMoves } from '../../system/feel';
  import Cell from './Cell.svelte'; import Circles from './Circles.svelte'; import { useParty } from './party.svelte';
  let { bare, mini }: { bare: boolean; /** Only the party, for the panel beside the strip. */ mini: boolean } = $props(); const party = useParty(), moves = useMoves();
  // Whoever is in the party with you is up there already.
  const apart = (f: { id: string }) => !party.joined || !party.here.includes(f.id);
</script>
<Head />
{#if party.on}<Cell {bare} />{/if}
{#if party.joined}<div class="part" in:moves.arrive={{ y: 24 }} out:moves.fold><div class="circles" class:many={party.everyone.length > 9}><Circles /></div>
  <div class="more"><Button actionSize="regular" contentSpec={{ text: 'See more' }} onclick={e => party.see(e)} /></div></div>{/if}
{#if !mini}{#if party.music && !party.joined}<MusicCell />{/if}<Waiting />
<Group title="Friends" count={party.online.filter(apart).length} i={1}><div class="stack">{#each party.friends.filter(apart) as person (person.id)}<PersonRow {person} ring={false} />{/each}</div></Group>
<Group title="Activity" i={2}><div class="stack">{#each party.news.slice(0, 2) as item (item.id)}<NewsRow {item} />{/each}</div></Group><Group title="Your week" i={3}><MiniWeek /></Group><Group title="Yours" i={4}><Yours /></Group>{/if}
<style>
  .part { display: grid; gap: var(--hub-gap); min-width: 0; } .stack { display: grid; gap: var(--hub-gap); } .more { display: grid; justify-items: center; }
  .many.circles { height: 460px; } .circles { transition: height var(--move); height: 320px; margin: -8px calc(-1 * var(--hub-gutter)) 0; }
</style>
