<!-- 8. Anywhere there is a row: what has more inside opens right there, and its parts come out beside it. No page in between. -->
<script lang="ts">
  import { tick } from 'svelte';
  import { Button, Card, Cell, Cutout, Page, Section, Text } from '../../coastal';
  import { springClock, useLink } from '../../coastal/materials/linked.svelte';
  import Thumb from './Thumb.svelte';
  import { count, insides, mine, placesOf, shelf, stateWords, type Inside } from './data.svelte';
  import { up } from './up.svelte';
  let { inside }: { inside: Inside } = $props();
  const link = useLink(); let open = $state<string>(), group = $state(0), row = $state<HTMLElement>();
  const items = $derived([...new Map([inside, ...insides].map((one) => [one.id, one])).values()].flatMap((one, i) => [{ one: one as Inside | undefined, id: one.id, name: one.name, art: one.tall, shape: one.kind === 'album' ? 'square' as const : 'poster' as const }, ...shelf.slice(i, i + 1).map((other) => ({ one: undefined, id: other.id, name: other.name, art: other.tall, shape: 'poster' as const }))]));
  const clock = springClock('push'), widths = new Map<string, HTMLElement>(); let stop = () => {};
  const press = async (one: Inside) => {
    const was = open, shut = was && widths.get(was);
    if (was === one.id) { const node = shut!, full = Math.min(node.scrollWidth, innerWidth); stop(); clock.set(1); clock.to(0, node); node.style.overflow = 'clip'; stop = link.run((dt) => { const on = clock.step(dt); node.style.width = `${(full * Math.max(0, clock.value)).toFixed(1)}px`; if (!on) open = undefined; return on; }); return; }
    group = placesOf(one)[mine.at(one)]!.g; open = one.id; await tick();
    const node = widths.get(one.id)!, scroller = row!.closest<HTMLElement>('[data-row-of]')!.querySelector<HTMLElement>('.row') ?? scrollerOf(node), card = node.previousElementSibling as HTMLElement, full = Math.min(node.scrollWidth, innerWidth), from = scroller.scrollLeft, edge = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--space-edge')), to = from + card.getBoundingClientRect().left - edge;
    stop(); clock.set(0); clock.to(1, node); node.style.overflow = 'clip'; const snap = scroller.style.scrollSnapType; scroller.style.scrollSnapType = 'none';
    stop = link.run((dt) => { const on = clock.step(dt); node.style.width = on ? `${(full * clock.value).toFixed(1)}px` : ''; scroller.scrollLeft = from + (to - from) * clock.value; link.moved([scroller]); if (!on) { node.style.overflow = ''; scroller.style.scrollSnapType = snap; } return on; });
  };
  const scrollerOf = (node: HTMLElement) => { let at: HTMLElement | null = node; while (at && !/auto|scroll/.test(getComputedStyle(at).overflowX)) at = at.parentElement; return at ?? document.documentElement; };
  const keep = (id: string) => (node: HTMLElement) => { widths.set(id, node); return () => widths.delete(id); };
</script>

{#snippet says()}<span class="says">Something to <Cutout text="get into" /></span>{/snippet}
<div class="room" data-row-of bind:this={row}>
<Page>
  <Section title="Something to get into" {says}>
    {#each items as item (item.id)}{@const one = item.one}
      {#if one}{@const is = open === one.id}{@const list = placesOf(one)}
        <div class="item" class:is>
          <Card name={item.name} art={item.art} shape={item.shape} caption line={is ? 'Close' : `${one.groups.length > 1 && one.kind === 'show' ? count(one.groups.length, 'season', 'seasons') : count(list.length, one.one, one.many)}, ${stateWords(one, list[mine.at(one)]!.part).toLowerCase()}`} onclick={() => press(one)} />
          {#if is}<div class="inside" {@attach keep(one.id)}><div class="parts">
            {#if one.groups.length > 1}{#snippet groups()}{#each one.groups as each, g (each.name)}<Cell label={each.name} value={String(each.parts.length)} pressed={g === group} onclick={() => { group = g; }} />{/each}{/snippet}<div class="which"><Button label={one.groups[group]!.name} menu={groups} /></div>{/if}
            {#each list.filter((place) => place.g === group) as place (place.part.id)}<Thumb inside={one} {place} onopen={(from) => up.open({ inside: one, list, at: place.i, from: () => from })} />{/each}
          </div></div>{/if}
        </div>
      {:else}<Card name={item.name} art={item.art} caption line="Show" onclick={() => {}} />{/if}
    {/each}
  </Section>
  <div class="hint"><Text quiet>Press {inside.name}. What is inside comes out of it, and a second press puts it back.</Text></div>
</Page>
</div>

<style>
  .room { display: grid; align-content: center; min-height: 100svh; pointer-events: auto; }
  .says { font: var(--text-title); letter-spacing: var(--tracking-tight); }
  .item { display: flex; gap: var(--space-gap); }
  .inside { min-width: 0; }
  .parts { display: flex; gap: var(--space-gap); width: max-content; }
  .which { display: grid; align-items: center; height: var(--outer-card, var(--size-card)); }
  .hint { padding-inline: var(--space-edge); }
</style>
