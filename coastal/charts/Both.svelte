<!--
  What you and whoever you pick would all watch. Press a friend and they stand with you, several people as one,
  and the picture beside you is what is on all of your lists.
-->
<script lang="ts">
  import Avatar from '../elements/Avatar.svelte';
  import Heads from '../elements/Heads.svelte';
  import type { Face } from '../elements/note';
  import Swap from '../materials/Swap.svelte';
  import Shot from './Shot.svelte';
  let { you, people, picked = $bindable([]), thing, onpress }: {
    you: Face;
    /** Whoever could watch along, with how they are. Five fit in a line. */
    people: Face[];
    /** The names of those who stand with you. */
    picked?: string[];
    /** What all of you have on your lists. Without it there is nothing you share. */
    thing?: { name: string; art: string };
    /** That one was pressed. */
    onpress?: () => void;
  } = $props();
  const flip = (name: string) => { picked = picked.includes(name) ? picked.filter((one) => one !== name) : [...picked, name]; };
  const us = $derived([you, ...people.filter(({ name }) => picked.includes(name))].map(({ name, art }) => ({ name, art })));
</script>

<span class="both">
  <span class="who">
    <span class="us"><Swap fit="high" id={us.map(({ name }) => name).join()} what={{ us }}>{#snippet children({ us })}<Heads faces={us} />{/snippet}</Swap></span>
    <span class="all" role="group" aria-label="Who watches along">{#each people as person (person.name)}{@const on = picked.includes(person.name)}
      <span class="one" class:back={!on}><Avatar {...person} label={`${person.name}, ${person.status?.label ?? 'not here'}, ${on ? 'with you' : 'not with you'}`} onclick={() => flip(person.name)} /></span>
    {/each}</span>
  </span>
  <span class="thing"><Shot art={thing?.art} disabled={!thing || !picked.length} label={thing ? `${thing.name}. Ask them along` : 'Nothing on all of your lists'} onclick={onpress} /></span>
</span>

<style>
  .both { position: absolute; inset: 0; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--space-gap); }
  .who { display: grid; align-content: space-between; min-width: 0; }
  .us { display: block; height: var(--size-control); }
  .all { display: flex; justify-content: space-between; }
  .one { position: relative; display: block; border-radius: var(--radius-round); }
  /* Whoever is not with you steps back under the shade. Their dot stays, it says whether they could. */
  .one::after { content: ''; position: absolute; inset: 0; border-radius: inherit; background: transparent; pointer-events: none; transition: background var(--motion); }
  .back::after { background: var(--fill-shade); }
  .thing { display: block; height: 100%; aspect-ratio: var(--shape-poster); }
  img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; }
</style>
