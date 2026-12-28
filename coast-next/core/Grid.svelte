<!-- The library: the one grid there is, for every type and every part of it. Its letters begin a line, everything in it says its name, and nothing stands over it. -->
<script lang="ts">
  import { Button, Card, Empty, Lazy, Letters, Marked, Section } from '../../coastal';
  import { lotsOf, marksOf, type Lot } from '../../src/next/library/sentence';
  import Title from '../card/Title.svelte';
  import * as pool from '../row-styles/pool';
  import { useCore } from './core.svelte';
  import { entryOf } from './library';
  import Work from './Work.svelte';
  const core = useCore();
  let list = $state<ReturnType<typeof Lazy>>(), at = $state<string>();
  const order = $derived(core.saidNow.order), lots = $derived(lotsOf(core.inGrid, order, core.held));
  /** What shows through the mark: something wide, if there is any. */
  const art = (lot: Lot) => { const all = lot.ids.map((id) => entryOf(id, '')), found = all.find((one) => ('title' in one ? one.title.wide : 'work' in one && one.work.wide)) ?? all[0]!; return 'title' in found ? pool.wideOf(found.title) : 'work' in found ? found.work.wide ?? found.work.art : 'person' in found ? found.person.art : undefined; };
</script>

{#snippet none()}<Empty sky="night" title="Nothing like that" line="Try fewer words at the foot."><Button material="clear" icon="refresh" label="Back to everything" onclick={() => core.clear()} /></Empty>{/snippet}

<Section title="Library" alone list="whole" shown={JSON.stringify([core.at.id, core.saidNow])} instead={lots.length ? undefined : none}>
  <Letters label="Go to" marks={marksOf(lots, order)} {at} onto={(id) => { at = id; list?.show(id); }}>
    <Lazy bind:this={list} label="Library" gap="section" items={lots} key={({ key }) => key} onat={(id) => (at = id)}>{#snippet children(lot)}
      <Marked mark={lot.mark} says={lot.says} many={lot.ids.length} art={art(lot)}>{#each lot.ids as id (id)}{@const one = entryOf(id, core.asked.from)}
        {#if 'work' in one}<Work work={one.work} picks={core.picks} />
        {:else if 'person' in one}<Card shape="circle" caption name={one.person.name} line={one.person.line} art={one.person.art} onclick={() => core.go({ page: 'person' })} />
        {:else}<Title title={pool.card(one.title, one.line ?? pool.factsOf(one.title), one.facts)} kind={one.title.kind === 'show' ? 'series' : 'film'} caption picks={core.picks} onopen={() => core.open(one.title.id)} />{/if}
      {/each}</Marked>
    {/snippet}</Lazy>
  </Letters>
</Section>
