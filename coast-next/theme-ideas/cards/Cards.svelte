<!-- The themes as a grid of squares, drawn as one of twenty ideas. The number on top picks which. -->
<script lang="ts" generics="T extends { id: string; name: string; theme: Theme }">
  import { Segmented, Stack, Text, type Theme } from '../../../coastal';
  import Card from './Card.svelte';
  import { cardIdeas } from './cards';
  let { themes, value, art, onpick }: { themes: T[]; value?: string; art: string; onpick: (theme: T) => void } = $props();
  // The address says which one, as `#card-7`, so a link leads to it.
  const [, number] = /^#card-(\d+)$/.exec(typeof location === 'undefined' ? '' : location.hash) ?? [];
  let at = $state(Math.max(1, Math.min(cardIdeas.length, Number(number) || 1)));
  const idea = $derived(cardIdeas[at - 1]!);
  $effect(() => { try { history.replaceState(null, '', `#card-${at}`); } catch { /* a page that may not change its address */ } });
</script>

<Stack>
  <div class="top">
    <Segmented label="Card idea" options={cardIdeas.map((_, i) => ({ value: String(i + 1), label: String(i + 1) }))} bind:value={() => String(at), (to) => (at = Number(to))} />
    <div class="name"><Text role="title" as="h2">{at}. {idea.name}</Text><Text role="small" quiet>{idea.line}</Text></div>
  </div>
  {#key idea}<div class="grid" role="radiogroup" aria-label="Themes">{#each themes as one (one.id)}<Card {idea} name={one.name} theme={one.theme} {art} on={one.id === value} onpick={() => onpick(one)} />{/each}</div>{/key}
</Stack>

<style>
  .top { display: grid; gap: var(--space-gap); justify-items: start; min-width: 0; }
  .name { display: grid; gap: var(--space-tight); }
  .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-gap) var(--space-nest); }
</style>
