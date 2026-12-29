<!-- The library in four shapes, by number. `#2` opens one, `#all` stands them under each other with the same covers. -->
<script lang="ts">
  import { Dock, Frame, Lazy, Marked, Page, Section, Segmented, Stack } from '../../coastal';
  import { lotsOf } from '../../src/next/library/sentence';
  import { provideCore } from '../core/core.svelte';
  import { all, entryOf, parts, type Type } from '../core/library';
  import * as pool from '../row-styles/pool';
  import { providePlays } from '../core/plays.svelte';
  import Cards from './Cards.svelte';
  import { shaped, shapes } from './shapes';
  provideCore(); providePlays();
  const [first, second] = location.hash.slice(1).split('-');
  let shape = $state(first && (first === 'all' || shapes.some(({ id }) => id === first)) ? first : 'all'), type = $state<Type>(parts.find(({ value }) => value === second)?.value ?? 'movie');
  const mine = $derived(all.filter(({ kind }) => kind === type)), held = $derived(parts.find(({ value }) => value === type)!.held);
  const lots = $derived(lotsOf(mine, 'title', held)), now = $derived(shapes.find(({ id }) => id === shape));
  const artOf = (id: string) => { const one = entryOf(id, ''); return 'title' in one ? pool.wideOf(one.title) : 'work' in one ? one.work.wide ?? one.work.art : undefined; };
  $effect(() => { history.replaceState(null, '', `#${shape}-${type}`); });
</script>

{#snippet content()}<Page>
  {#key `${shape} ${type}`}
    {#if now}<div {@attach shaped(now.ratio)}><Section title="Library" alone list="whole"><Lazy label="Library" gap="section" items={lots} key={({ key }) => key}>{#snippet children(lot)}
      <Marked mark={lot.mark} many={lot.ids.length} art={artOf(lot.ids[0]!)}><Cards ids={lot.ids} /></Marked>
    {/snippet}</Lazy></Section></div>
    {:else}<Stack gap="section">{#each shapes as { id, says, ratio } (id)}<div {@attach shaped(ratio)}><Section title={says}><Cards ids={mine.slice(0, 12).map(({ id }) => id)} /></Section></div>{/each}</Stack>{/if}
  {/key}</Page>
{/snippet}
{#snippet bar()}<Dock at="top">
  {#snippet start()}<Segmented label="Shape" options={[{ value: 'all', label: 'All four' }, ...shapes.map(({ id, label }) => ({ value: id, label }))]} bind:value={shape} />{/snippet}
  {#snippet end()}<Segmented label="Type" options={parts.map(({ value, label }) => ({ value, label }))} bind:value={() => type, (to) => (type = to as Type)} />{/snippet}
</Dock>{/snippet}

<Frame {content} {bar} />
