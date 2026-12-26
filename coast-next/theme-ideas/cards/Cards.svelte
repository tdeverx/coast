<!-- The themes as a grid of squares, drawn as one of twenty ideas. The number on top picks which. -->
<script lang="ts" generics="T extends { id: string; name: string; theme: Theme }">
  import { Segmented, Stack, type Theme } from '../../../coastal';
  import Card from './Card.svelte';
  import { cardIdeas } from './cards';
  /** The ones Taylor picked, by the number they had among the twenty. */
  const picked = [15, 13, 4];
  let { themes, value, art, onpick }: { themes: T[]; value?: string; art: string; onpick: (theme: T) => void } = $props();
  // The address says which one, as `#card-7`, so a link leads to it.
  const [, number] = /^#card-(\d+)$/.exec(typeof location === 'undefined' ? '' : location.hash) ?? [];
  let at = $state(picked.includes(Number(number)) ? Number(number) : picked[0]!);
  const idea = $derived(cardIdeas[at - 1]!);
  $effect(() => { try { history.replaceState(null, '', `#card-${at}`); } catch { /* a page that may not change its address */ } });
</script>

<Stack>
  <div class="top">
    <Segmented label="Card idea" options={picked.map((n) => ({ value: String(n), label: `${n}. ${cardIdeas[n - 1]!.name}` }))} bind:value={() => String(at), (to) => (at = Number(to))} />
  </div>
  {#key idea}<div class="grid" role="radiogroup" aria-label="Themes">{#each themes as one (one.id)}<Card {idea} name={one.name} theme={one.theme} {art} on={one.id === value} onpick={() => onpick(one)} />{/each}</div>{/key}
</Stack>

<style>
  .top { display: grid; gap: var(--space-gap); justify-items: start; min-width: 0; }
  .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-gap) var(--space-nest); }
</style>
