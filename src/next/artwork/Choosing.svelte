<!--
  The artwork of one title on the shared canvas: how its pictures look together on its card and on top of its page, and everything there is to pick from in the sidebar.
  A press there only changes what stands on the canvas. Everyone has it once it is saved.
-->
<script module lang="ts">
  import { startGround, type Ground } from 'coastal/studio';
  /** What it stands on, the next time too. */
  let ground = $state.raw<Ground>(startGround);
</script>
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Card, Cell, Cells, Hero, Section, Stack, factSays } from 'coastal';
  import { Background, Studio, type Beside } from 'coastal/studio';
  import type { ArtworkSlot } from '#lib/media/artwork-choice.js';
  import { badgesOf, type Kind } from '../card/badges';
  import { minute } from '../card/facts.svelte';
  import { places } from '../card/places.svelte';
  import { iconOf, picturesOf, thumbsOf } from '../pictures';
  import { factsOf, heroOf, madeOf, nameOf } from '../titles';
  import All from './All.svelte';
  import { names } from './choose';
  import type { Picking } from './picking.svelte';
  import Shelf from './Shelf.svelte';
  let { picking, set, open, onbeside, onclose }: {
    picking: Picking;
    /** Someone wants the pictures in the sidebar. */
    set: boolean;
    /** The sidebar is open. */
    open: boolean;
    onbeside: (beside: Beside | undefined) => void;
    onclose: () => void;
  } = $props();
  /** by hand: as many as someone goes through in a row before they would rather see all of them */
  const FIRST = 12;
  const shown = $derived(picking.shown!), place = $derived(picking.place), page = $derived(place === 'page'), made = $derived(madeOf(shown.kind));
  const as = $derived<Kind>(made === 'episode' ? 'episode' : made === 'film' || made === 'collection' ? 'film' : 'series');
  const facts = $derived(factsOf(shown)), top = $derived(heroOf(shown)), behind = $derived(picturesOf(shown, true, 'whole')[0]);
  const line = $derived(top.facts?.map(factSays).join(', '));
  // Without a picture of its own there is still something for the glass to stand on.
  const stood = $derived<Ground>(ground.on === 'art' && !behind ? { ...ground, on: 'dots' } : ground);

  /** All of one sort, one page further in. */
  let further = $state<ArtworkSlot>();
  let beside = $state.raw<Beside>();
  const many = $derived(picking.changed.length);
  $effect(() => {
    const now = beside && { ...beside, further: further && { id: `artwork ${further}`, title: names[further], content: whole, back: () => (further = undefined) }, foot, footed: many > 0, gone: () => { further = undefined; onclose(); } };
    untrack(() => onbeside(now));
  });
  $effect(() => () => untrack(() => onbeside(undefined)));
  const deeper = (event: MouseEvent) => {
    const to = (event.target as Element).closest?.('a')?.getAttribute('href');
    const slot = to?.startsWith('#all-') ? (to.slice(5) as ArtworkSlot) : undefined;
    if (slot) { event.preventDefault(); further = slot; }
  };
</script>

{#snippet whole(_: boolean, { id }: { id: string })}<All {picking} of={id.replace('artwork ', '') as ArtworkSlot} />{/snippet}
{#snippet foot()}<Stack across><Button icon="undo" bare label="Undo what you changed" disabled={picking.busy} onclick={picking.undo} /><Button icon="check" label="Save for everyone" busy={picking.busy} whenBusy={{ label: 'Saving' }} onclick={() => void picking.save()} /></Stack>{/snippet}
{#snippet options()}
  {#each picking.slots as slot (slot)}<Section title={names[slot]} href={`#all-${slot}`} size="large" mark={String(picking.options(slot).length)}><Shelf {picking} of={slot} many={FIRST} /></Section>{/each}
  {#if picking.coming || picking.lacks}<Cells label="Jellyfin"><Cell icon="server" label={picking.coming ? 'Asking Jellyfin for more' : 'Some pictures are missing'} line={picking.coming ? undefined : 'Not every source answered'} busy={picking.coming} onclick={picking.coming ? undefined : picking.again} /></Cells>{/if}
  <Cells title="Canvas"><Background bind:ground /></Cells>
{/snippet}
{#snippet actions()}
  <Button material="clear" icon="play" label="Play" />
  <Button bare material="none" icon="bookmark" label="Keep for later" />
  <Button bare material="none" icon="more" label="More" />
{/snippet}

<svelte:document onclickcapture={deeper} />
<Studio id="artwork" title={picking.name} full fill={page} {page} art={behind} ground={stood} open={set && open} onbeside={(to) => (beside = to)} {onclose} options={set ? options : undefined}>
  {#if page}<Hero titles={[top]} full {actions} />
  {:else}{@const large = place === 'large'}{@const upright = place === 'upright'}
    <Card name={nameOf(shown)} size={large ? 'large' : 'card'} shape={upright ? 'poster' : 'wide'} icon={iconOf(made)} art={large ? picturesOf(shown, true, 'large') : upright ? picturesOf(shown, false) : thumbsOf(shown)} logo={large ? shown.logo ?? undefined : undefined} line={large ? line : undefined}
      leads={large ? { icon: 'info', label: 'Learn more' } : undefined} badges={badgesOf(facts, minute(), places.coloured)} corners={places.now[as]} onclick={() => {}} />
  {/if}
</Studio>
