<!-- The library grid, the same for everything that is all of something. Its letters begin a line, and nothing stands over it. -->
<script lang="ts">
  import { Button, Empty, Lazy, Letters, Marked, Section } from '../../coastal';
  import { lotsOf, marksOf, type Lot } from '../../src/next/library/sentence';
  import Title from '../card/Title.svelte';
  import * as pool from '../row-styles/pool';
  import { useCore } from './core.svelte';
  import { titleOf } from './data';
  import { workOf } from './media';
  import Work from './Work.svelte';
  const core = useCore();
  let list = $state<ReturnType<typeof Lazy>>(), at = $state<string>();
  const order = $derived(core.saidNow.order), lots = $derived(lotsOf(core.inGrid, order, core.held));
  const art = (lot: Lot) => { if (core.medium) { const work = workOf(core.medium, lot.ids[0]!); return work.wide ?? work.art; } const found = lot.ids.map(titleOf).find((title) => title?.wide); return found && pool.wideOf(found); };
</script>

{#snippet none()}<Empty sky="night" title="Nothing like that" line="Something is set in the filter."><Button material="clear" icon="refresh" label="Back to normal" onclick={() => core.clear(core.settings)} /></Empty>{/snippet}

<Section title={core.page.name} alone list="whole" shown={JSON.stringify(core.saidNow)} instead={lots.length ? undefined : none}>
  <Letters label="Go to" marks={marksOf(lots, order)} {at} onto={(id) => { at = id; list?.show(id); }}>
    <Lazy bind:this={list} label={core.page.name} gap="section" items={lots} key={({ key }) => key} onat={(id) => (at = id)}>{#snippet children(lot)}
      <Marked mark={lot.mark} says={lot.says} many={lot.ids.length} art={art(lot)}>{#each lot.ids as id (id)}{#if core.medium}<Work work={workOf(core.medium, id)} caption={core.medium === 'album'} picks={core.picks} />{:else}{@const title = titleOf(id)!}<Title title={pool.card(title, pool.factsOf(title))} kind={title.kind === 'show' ? 'series' : 'film'} picks={core.picks} onopen={() => core.open(id)} />{/if}{/each}</Marked>
    {/snippet}</Lazy>
  </Letters>
</Section>
