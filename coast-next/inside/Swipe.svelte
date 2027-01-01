<!-- 1. A row of parts, and a press brings them up as cards to swipe between. -->
<script lang="ts">
  import { Button, Cell, Page, Section, Segmented, screen } from '../../coastal';
  import Thumb from './Thumb.svelte';
  import Top from './Top.svelte';
  import { large, mine, placesOf, type Inside } from './data.svelte';
  import { up } from './up.svelte';
  let { inside }: { inside: Inside } = $props();
  const list = $derived(placesOf(inside)); let picked = $state<number>();
  const at = $derived(list[mine.at(inside)]!), g = $derived(picked ?? at.g), group = $derived(inside.groups[g]!), many = $derived(inside.groups.length);
  const find = (id: string) => [...document.querySelectorAll<HTMLElement>('[data-part]')].find((node) => node.dataset.part === id);
</script>

{#snippet top()}<Top {inside} covered={!!up.now} />{/snippet}
{#snippet groups()}{#each inside.groups as one, i (one.name)}<Cell label={one.name} value={String(one.parts.length)} pressed={i === g} onclick={() => { picked = i; }} />{/each}{/snippet}
{#snippet chooses()}{#if many > 4 || screen.phone}<Button label={group.name} menu={groups} />{:else}<Segmented label="Which {inside.group}" options={inside.groups.map(({ name }, i) => ({ value: String(i), label: name }))} value={String(g)} onchange={(to) => { picked = Number(to); }} />{/if}{/snippet}
<Page hero={top}>
  <Section title={large(inside.many)} shown={String(g)} at={at.g === g ? at.p : 0} end={many > 1 ? chooses : undefined}>
    {#snippet children(shown)}{@const which = Number(shown)}
      {#each list.filter((one) => one.g === which) as place (place.part.id)}
        <Thumb {inside} {place} onopen={(from) => up.open({ inside, list, at: place.i, from: () => from, back: (to) => find(to.part.id) })} />
      {/each}
    {/snippet}
  </Section>
</Page>
