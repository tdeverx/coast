<!-- The subtitles in the side: which ones, what they look like, and one page further looking for more. Beside it the film plays on, so everything is seen on the words themselves. On a phone there is no beside, so they stand on top of it. -->
<script lang="ts">
  import { Button, Cell, Cells, Dock, Empty, Field, Picker, screen, Side, Stack, Swap, Switch, Words, type SidePage } from '../../coastal';
  import { findable, type Demo } from './demo.svelte';
  import Looks from './Looks.svelte';
  let { demo, open, onclose }: { demo: Demo; open: boolean; onclose: () => void } = $props();
  let further = $state(false), release = $state(''), exact = $state(false), spoken = $state(false);
  const all = $derived(demo.found.filter((one) => (!exact || one.exact) && (!spoken || !one.forced) && one.name.toLowerCase().includes(release.trim().toLowerCase())));
  const shows = $derived(demo.looking ? 'busy' : all.length ? 'found' : 'none');
  const page: SidePage = { id: 'find', title: 'Find subtitles', content: find };
  $effect(() => { if (!open) further = false; });
  const go = () => { further = true; demo.search(); };
</script>

<svelte:window onkeydown={(event) => { if (event.key !== 'Escape' || !open || event.defaultPrevented) return; event.preventDefault(); if (further) further = false; else onclose(); }} />

{#snippet find()}<Stack>
  <Cells label="What to look for">
    <Picker icon="globe" label="Language" options={findable.map((one) => ({ value: one, label: one }))} bind:value={() => demo.tongue, (to) => { demo.tongue = to as string; demo.search(); }} />
    <Cell icon="search" label="Release"><Field kind="search" bind:value={release} placeholder="Any" /></Cell>
    <Cell icon="check" label="Exact matches only"><Switch bind:on={exact} /></Cell>
    <Cell icon="chat" label="Hide forced tracks"><Switch bind:on={spoken} /></Cell>
  </Cells>
  <Swap fit="high" id={shows} what={{ shows, all }}>{#snippet children({ shows, all })}
    {#if shows === 'busy'}<Cells title="Found"><Cell icon="search" label="Searching" busy /></Cells>
    {:else if shows === 'none'}<Empty icon="subtitles" title="No subtitles found" line="Try another language, or leave the release open." />
    {:else}<Cells title="Found" message="From OpenSubtitles">{#each all as one (one.id)}{@const has = demo.got.includes(one.id)}
      <Cell label={one.name} line={one.line}><Button bare size="small" icon={has ? 'check' : 'download'} label={has ? 'Selected' : 'Download'} disabled={has || (!!demo.getting && demo.getting !== one.id)} busy={demo.getting === one.id} onclick={() => demo.fetch(one.id)} /></Cell>
    {/each}</Cells>{/if}
  {/snippet}</Swap>
</Stack>{/snippet}
{#snippet seen()}<div class="seen" data-corner><img src={demo.now.art} alt="" />{#if demo.language !== 'Off'}<span><Words {...demo.look} size={demo.look.size * 0.8}>{demo.words}</Words></span>{/if}</div>{/snippet}

<Side label="Subtitles" {open} onclose={screen.narrow ? onclose : undefined} page={undefined} deeper={further ? page : undefined} back={further ? () => (further = false) : undefined} preview={screen.phone ? seen : undefined}>
  {#snippet header()}<Dock at="top">{#snippet end()}<Button bare icon="close" label="Close" onclick={onclose} />{/snippet}</Dock>{/snippet}
  <Stack>
    <Cells title="Subtitles">
      {#each demo.tongues as one (one)}<Cell label={one} pressed={one === demo.language} onclick={() => (demo.language = one)} />{/each}
      <Cell icon="search" label="Find more" opens onclick={go} />
    </Cells>
    <Swap fit="high" id={demo.language === 'Off' ? undefined : 'look'} what={demo.language === 'Off' ? undefined : true}>{#snippet children()}<Cells title="Look"><Looks {demo} /></Cells>{/snippet}</Swap>
  </Stack>
</Side>

<style>
  .seen { --corner: var(--radius); --side: var(--size-panel); position: relative; aspect-ratio: 16 / 9; overflow: hidden; }
  img { display: block; width: 100%; height: 100%; object-fit: cover; }
  span { position: absolute; inset: auto var(--space-gap) var(--space-gap); text-align: center; }
</style>
