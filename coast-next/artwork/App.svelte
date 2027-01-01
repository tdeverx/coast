<!-- Choosing the artwork of a title, on a page that is one canvas, like an automation and the award studio. An address like `#eternally-yours` opens another title. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Dock, Edge, Frame, Icon, Pill, Segmented, Side, Stack, Swap, Text, screen } from '../../coastal';
  import type { Beside } from '../../coastal/studio';
  import All from './All.svelte';
  import Choosing from './Choosing.svelte';
  import { all, bring, names, Picking, slots, type Place, type Slot } from './picking.svelte';
  const small = $derived(screen.narrow), every = all.map((title) => new Picking(title));
  const read = () => { const [id, slot] = decodeURIComponent(location.hash.slice(1)).split('--'); return { id, slot: slots.find((one) => one === slot) as Slot | undefined }; };
  let at = $state.raw(read()), open = $state(untrack(() => !small)), beside = $state.raw<Beside>(), wide = $state(0);
  const picking = $derived(every.find(({ title }) => title.id === at.id) ?? every[0]!), many = $derived(picking.changed.length);
  const places: { value: Place; label: string }[] = [{ value: 'upright', label: 'Portrait' }, { value: 'lying', label: 'Landscape' }, { value: 'large', label: 'Large' }, { value: 'page', label: 'Hero' }];
  // A title that is opened later brings its own.
  $effect(() => { void bring(picking.title); });
  const further = $derived(at.slot && { id: at.slot, title: names[at.slot], content: whole });
  const back = () => { location.hash = picking.title.id; };
</script>

<svelte:window onhashchange={() => (at = read())} onkeydown={(event) => { if (event.key === 'Escape' && !event.defaultPrevented) open = false; }} />

{#snippet content()}<Choosing {picking} {open} onbeside={(to) => (beside = to)} onclose={() => (open = false)} />{/snippet}
{#snippet whole(_: boolean, { id }: { id: string })}<All {picking} of={id as Slot} />{/snippet}
{#snippet look()}<Segmented label="Where it shows" options={places} bind:value={() => picking.place, (to) => { picking.place = to as Place; }} />{/snippet}
{#snippet bar()}<Dock at="top" shown={!(small && open)} leave={wide} under={screen.phone ? look : undefined}>{#snippet beside()}<Stack across="wrap"><Button icon="left" label="Back" />{#if !screen.phone}{@render look()}{/if}</Stack>{/snippet}</Dock>{/snippet}
{#snippet blur()}<Edge at="right" shade shown={open} />{/snippet}
{#snippet foot()}<Stack across><Button icon="undo" bare label="Undo what you changed" onclick={picking.undo} /><Button icon="check" label="Save for everyone" onclick={picking.save} /></Stack>{/snippet}
{#snippet hub()}<Side label="Artwork" {open} onclose={small ? () => (open = false) : undefined} page={beside} deeper={further} back={further && back} preview={beside?.preview} {foot} footed={many > 0}>{''}</Side>{/snippet}
{#snippet pill()}<Pill label={open ? 'Close' : 'Artwork'} upright={open} pressed={open} bind:width={wide} onclick={() => (open = !open)}><Swap fit id={String(open)} what={{ open }}>{#snippet children({ open })}{#if open}<Icon name="close" />{:else}<Stack across gap="nest"><Icon name="image" /><Text>Artwork</Text></Stack>{/if}{/snippet}</Swap></Pill>{/snippet}

<Frame {content} {bar} {blur} {hub} {pill} />
