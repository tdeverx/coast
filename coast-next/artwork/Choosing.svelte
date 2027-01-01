<!--
  The artwork of one title on the canvas: how its pictures look together, and everything there is to pick from in the sidebar.
  A press there only changes what stands on the canvas. Everyone else has it once it is saved.
-->
<script lang="ts">
  import { Button, Cells, Hero, Section, type Featured } from '../../coastal';
  import { Background, startGround, Studio, type Beside } from '../../coastal/studio';
  import Title from '../card/Title.svelte';
  import { sample } from '../card/titles';
  import { names, slots, type Picking, type Slot } from './picking.svelte';
  import Shelf from './Shelf.svelte';
  let { picking, open, onbeside, onclose }: {
    picking: Picking;
    /** The side with the pictures is open. */
    open: boolean;
    onbeside: (beside: Beside | undefined) => void;
    onclose: () => void;
  } = $props();
  /** by hand: as many as someone goes through in a row before they would rather see all of them */
  const FIRST = 12;
  let ground = $state.raw(startGround);
  const { title } = $derived(picking), place = $derived(picking.place), page = $derived(place === 'page');
  const poster = $derived(picking.of('poster')), background = $derived(picking.of('background')), logo = $derived(picking.of('logo')), thumb = $derived(picking.of('thumb'));
  /** What everyone knows of it in the preview is made up. */
  const facts = sample('film').facts;
  const card = $derived({ id: title.id, name: title.name, tall: poster?.art ?? '', wide: (place === 'lying' ? (thumb ?? background)?.art : background?.large ?? background?.art) ?? '', logo: logo?.art, facts, line: title.facts.slice(0, 2).join(', ') });
  const top = $derived<Featured>({ id: title.id, name: title.name, logo: logo?.art, art: background && [background.large ?? background.art, background.art], facts: title.facts, story: title.story });
  /** The one that is saved stands right after the automatic one, so it is found again. */
  const first = (slot: Slot) => { const { options } = title, { [slot]: all } = options, kept = all.find(({ id }) => id === picking.saved[slot]), list = all.slice(0, FIRST); return kept ? [kept, ...list.filter((one) => one !== kept)] : list; };
</script>

{#snippet options()}
  {#each slots as slot (slot)}{#if title.options[slot].length}<Section title={names[slot]} href={`#${title.id}/${slot}`} mark={String(title.options[slot].length)}><Shelf {picking} of={slot} automatic options={first(slot)} /></Section>{/if}{/each}
  <Cells title="Canvas"><Background bind:ground /></Cells>
{/snippet}
{#snippet actions()}
  <Button material="clear" icon="play" label="Play" />
  <Button bare material="none" icon="bookmark" label="Keep for later" />
  <Button bare material="none" icon="more" label="More" />
{/snippet}
<Studio id="artwork" title={title.name} full fill={page} {page} art={background?.large ?? background?.art} {ground} {open} {onbeside} {onclose} {options}>
  {#if page}<Hero titles={[top]} full {actions} />{:else}<Title title={card} kind={title.kind} wide={place === 'lying'} large={place === 'large'} />{/if}
</Studio>
