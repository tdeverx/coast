<!-- 3. Ready looks. Subtitles come in a few ready looks, each shown on its own picture from a film. Press one to take it, then make it larger or smaller and give it your colour. -->
<script lang="ts">
  import { Button, Stack, Text, type Wording } from '../../../coastal';
  import type { Values } from '../../settings/list.svelte';
  import Dots from '../Dots.svelte';
  import { within } from '../hand';
  import { lookOf, put, spoken, wording } from '../said';
  import { pictures } from '../shared';
  import Still from '../Still.svelte';
  let { settings }: { settings: Values } = $props();
  const look = $derived(lookOf(settings));
  const ready: { name: string; look: Wording; proposed?: boolean }[] = [
    { name: 'Classic', look: { size: 100, face: 'coast', tint: 'light', on: 'shadow' } },
    { name: 'Cinema', look: { size: 100, face: 'coast', tint: 'amber', on: 'none' } },
    { name: 'Boxed', look: { size: 100, face: 'coast', tint: 'light', on: 'dark' } },
    { name: 'On glass', look: { size: 100, face: 'coast', tint: 'light', on: 'glass' } },
    { name: 'Large', look: { size: 150, face: 'coast', tint: 'light', on: 'dark' } },
    { name: 'Quiet', look: { size: 75, face: 'coast', tint: 'light', on: 'clear' } },
    { name: 'Paperback', look: { size: 110, face: 'serif', tint: 'light', on: 'shadow' }, proposed: true },
    { name: 'Typewriter', look: { size: 90, face: 'mono', tint: 'green', on: 'dark' }, proposed: true },
  ];
  // Which one it is goes by everything but the size and the colour, which are yours to change.
  const on = $derived(ready.find((one) => one.look.face === look.face && one.look.on === look.on && one.look.tint === look.tint) ?? ready.find((one) => one.look.face === look.face && one.look.on === look.on));
  const size = (by: number) => put(settings, { size: within(look.size + by, wording.least, wording.most) });
</script>

<Stack>
  <div class="grid">
    {#each ready as one, i (one.name)}
      <button type="button" aria-pressed={on === one} onclick={() => put(settings, one.look)}>
        <Still look={on === one ? look : one.look} art={pictures[(i * 5 + 1) % pictures.length]!.wide} words={spoken[2 + (i % 2)]!} scale={0.4} />
        <span class="name"><Text role="small" quiet={on !== one}>{one.name}</Text>{#if one.proposed}<Text role="small" quiet>Proposed font</Text>{/if}</span>
      </button>
    {/each}
  </div>
  <div class="yours">
    <Button icon="minus" bare label="Smaller" disabled={look.size <= wording.least} onclick={() => size(-10)} />
    <Text role="title" counts>{look.size}%</Text>
    <Button icon="plus" bare label="Larger" disabled={look.size >= wording.most} onclick={() => size(10)} />
  </div>
  <Dots lay="row" size="small" value={look.tint} onpick={(tint) => put(settings, { tint })} />
  <Text role="small" quiet>Subtitles that are part of the picture stay as they are.</Text>
</Stack>

<style>
  .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: var(--space-gap) var(--space-nest); }
  button { display: grid; gap: var(--space-tight); padding: 0; border: 0; background: none; color: inherit; text-align: start; cursor: pointer; pointer-events: auto; min-width: 0; }
  button[aria-pressed='true'] :global(.still) { outline: var(--size-line) solid var(--ink); outline-offset: calc(-1 * var(--size-line)); }
  .name { display: flex; justify-content: space-between; gap: var(--space-nest); }
  .yours { display: flex; align-items: center; justify-content: center; gap: var(--space-gap); }
</style>
