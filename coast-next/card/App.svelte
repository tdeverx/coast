<!-- The card in every kind, and beside it which badge goes where. A change shows on every card at once. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Edge, Frame, Icon, Page, Pill, Section, Segmented, Side, Stack, Swap, Text } from '../../coastal';
  import FrameRate from '../../coastal/tools/FrameRate.svelte';
  import Plate from '../../coastal/tools/Plate.svelte';
  import { kinds, type Kind } from './badges';
  import { row, sample } from './titles';
  import Title from './Title.svelte';
  import Where from './Where.svelte';
  let kind = $state<Kind>('film'), screen = $state(innerWidth);
  /** Too small for the page and the side next to each other, as in the reference. */
  const small = $derived(screen <= 2 * 408);
  let open = $state(untrack(() => !small));
  const rate = new URLSearchParams(location.search).has('fps');
  const rows = kinds.map(({ id, label }) => ({ id, label, titles: row(id) }));
</script>

<svelte:window bind:innerWidth={screen} onkeydown={(event) => { if (event.key === 'Escape' && small) open = false; }} />

{#snippet content()}
  <Page aside={open}>
    {#each rows as { id, label, titles } (id)}<Section title={label}>{#each titles as title (title.id)}<Title {title} kind={id} caption={id === 'episode' || id === 'album'} />{/each}</Section>{/each}
  </Page>
{/snippet}
{#snippet preview()}<Plate stage="half"><Title title={sample(kind)} {kind} /></Plate>{/snippet}
{#snippet blur()}<Edge at="right" shade shown={open && small} />{/snippet}
{#snippet hub()}
  <Side label="Badges" {open} preview={small ? preview : undefined}>
    {#snippet foot()}<Segmented arrows label="Kind of card" bind:value={() => kind, (id) => (kind = id as Kind)} options={kinds.map(({ id, label }) => ({ value: id, label }))} />{/snippet}
    <Where {kind} />
  </Side>
{/snippet}
{#snippet pill()}<Pill label="Badges" pressed={open} onclick={() => (open = !open)}><Stack across gap="nest"><Text>Badges</Text><Swap fit what={open ? 'close' : 'left'}>{#snippet children(name)}<Icon {name} />{/snippet}</Swap></Stack></Pill>{/snippet}

<Frame {content} {blur} {hub} {pill} />
{#if rate}<FrameRate />{/if}
