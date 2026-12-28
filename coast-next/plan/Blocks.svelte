<!-- What is on, one after another: each movie as high as it is long, with the break between. Dragged up or down one goes before or after another, on a touchscreen after holding it. A concept. -->
<script lang="ts">
  import { flip } from 'svelte/animate';
  import { tick } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { Button, Text } from '../../coastal';
  import Block from './Block.svelte';
  import { long, type Plan } from './plan.svelte';
  let { plan, still = false }: { plan: Plan; /** Only shows it, nothing can be taken out or moved. */ still?: boolean } = $props();
  const all = $derived(plan.titles.map((title, i, list) => ({ title, at: plan.at === undefined ? undefined : plan.at + list.slice(0, i).reduce((sum, one) => sum + long(one) + plan.pause, 0) })));
  /** The one in the hand, and how far from its place. */
  let held = $state<string>(), off = $state(0);
  /** As `--motion`. by hand: what a finger holds before it drags in place of scrolling */
  const move = 240, HOLD = 300, SLIP = 8;

  const drags = (id: string): Attachment<HTMLElement> => (node) => {
    const stop = new AbortController(), { signal } = stop;
    let grab = 0, from = { x: 0, y: 0 }, at = 0, wait: ReturnType<typeof setTimeout> | undefined, pointer: number | undefined;
    const night = node.parentElement!;
    const put = () => { off = at - grab - night.getBoundingClientRect().top - node.offsetTop; };
    const take = () => { held = id; node.setPointerCapture(pointer!); put(); };
    const place = async () => {
      put();
      // Past the middle of the one beside it, they change places.
      const top = node.offsetTop + off, foot = top + node.offsetHeight, up = node.previousElementSibling as HTMLElement | null, down = node.nextElementSibling as HTMLElement | null;
      const by = up && top < up.offsetTop + up.offsetHeight / 2 ? -1 : down && foot > down.offsetTop + down.offsetHeight / 2 ? 1 : 0;
      if (!by) return;
      plan.shifts(id, by); await tick(); if (held === id) put();
    };
    const drop = () => { clearTimeout(wait); pointer = undefined; if (held === id) held = undefined; off = 0; };
    node.addEventListener('pointerdown', (event) => {
      if (event.button || (event.target as Element).closest('button')) return;
      pointer = event.pointerId; from = { x: event.clientX, y: event.clientY }; at = event.clientY; grab = event.clientY - node.getBoundingClientRect().top;
      if (event.pointerType === 'touch') wait = setTimeout(take, HOLD);
    }, { signal });
    node.addEventListener('pointermove', (event) => {
      if (event.pointerId !== pointer) return;
      at = event.clientY;
      if (held === id) return void place();
      if (Math.hypot(event.clientX - from.x, event.clientY - from.y) < SLIP) return;
      if (event.pointerType === 'touch') drop(); else take();
    }, { signal });
    for (const end of ['pointerup', 'pointercancel'] as const) node.addEventListener(end, drop, { signal });
    node.addEventListener('touchmove', (event) => { if (held === id) event.preventDefault(); }, { signal, passive: false });
    return () => { stop.abort(); clearTimeout(wait); };
  };
  const keys = (id: string) => (event: KeyboardEvent) => { const by = { ArrowUp: -1, ArrowDown: 1 }[event.key]; if (!by || event.target !== event.currentTarget) return; event.preventDefault(); event.stopPropagation(); plan.shifts(id, by); };
</script>

<div class="night" role="list">{#each all as { title, at }, i (title.id)}
  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions (the arrow keys move it) -->
  <div class="one" class:held={held === title.id} class:moves={!still} role="listitem" aria-label={`${title.name}, ${i + 1} of ${all.length}`} aria-keyshortcuts={still ? undefined : 'ArrowUp ArrowDown'} tabindex={still ? undefined : 0} onkeydown={still ? undefined : keys(title.id)} style:--off={held === title.id ? `${off}px` : undefined} {@attach !still && drags(title.id)} animate:flip={{ duration: held === title.id ? 0 : move }}>
    <div class="lifts"><Block {title} {at}>{#if !still}<Button bare size="small" material="clear" icon="close" label={`Take out ${title.name}`} onclick={() => plan.shows(title, true)} />{/if}</Block></div>
    {#if i < all.length - 1}<span class="break"><Text role="small" quiet counts>{plan.pause ? `${plan.pause} min break` : ''}</Text></span>{/if}
  </div>
{/each}</div>

<style>
  .night { --minute: calc((var(--size-control) + var(--space-nest)) / 60); position: relative; display: grid; grid-template-columns: minmax(0, 1fr); }
  .one.moves { cursor: grab; user-select: none; -webkit-touch-callout: none; }
  .one.held { z-index: 1; cursor: grabbing; }
  .lifts { transition: transform var(--motion); }
  .held .lifts { transform: translateY(var(--off)); transition: none; }
  .break { display: grid; place-items: center; min-height: var(--space-gap); padding-block: var(--space-tight); }
</style>
