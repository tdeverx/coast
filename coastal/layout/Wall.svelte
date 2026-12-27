<!--
  Everything at once: as many posters as there are, as large as fits the screen, with nothing to scroll. On a phone they stay large enough to press, and the wall goes on down.
  In another order each one glides to its new place.
-->
<script lang="ts" generics="T">
  import type { Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { useMotion } from '../materials/linked.svelte';
  import { resized } from '../materials/resized';
  import { lay } from './lay';
  import { wallOf } from './wall';
  let { label, items, key, children }: {
    /** For a screen reader. */
    label: string;
    /** All of them, in the order they stand. */
    items: T[];
    /** What tells one from another, whatever its place. */
    key: (item: T) => string;
    /** Draws one: a poster `Card`. The wall says how large. */
    children: Snippet<[item: T]>;
  } = $props();
  const { follow } = useMotion();
  let room = $state.raw({ wide: 0, high: 0, gap: 0, least: 0 });
  const measure: Attachment<HTMLElement> = (node) => {
    const page = document.documentElement;
    const read = () => {
      const style = getComputedStyle(node), of = (name: string) => parseFloat(style.getPropertyValue(name));
      // by hand: down to what stands at the foot of the screen
      const next = { wide: node.clientWidth, high: innerHeight - (node.getBoundingClientRect().top + scrollY) - (2 * of('--space-edge') + of('--size-control')), gap: of('--space-nest'), least: 2 * of('--size-control') };
      if (Object.keys(next).some((name) => next[name as keyof typeof next] !== room[name as keyof typeof room])) room = next;
    };
    return resized(read, node, page);
  };
  // by hand: the shape of a poster, as in the tokens
  const each = $derived(wallOf(items.length, room, room.gap, 2 / 3, room.least));
  const rows = $derived(Math.ceil(items.length / each.across));
  const place = (i: number) => ({ x: (i % each.across) * (each.wide + room.gap), y: Math.floor(i / each.across) * (each.high + room.gap) });
</script>

<div class="wall" role="group" aria-label={label} {@attach lay({ '--outer-card': each.high, '--high': rows * (each.high + room.gap) - room.gap })} {@attach measure}>
  {#if each.wide}{#each items as item, i (key(item))}<div class="one" {@attach follow('--x', () => place(i).x, 'carry')} {@attach follow('--y', () => place(i).y, 'carry')}>{@render children(item)}</div>{/each}{/if}
</div>

<style>
  .wall { --high: 0px; height: var(--high); --outer-corner: var(--space-nest); position: relative; }
  .one { --x: 0px; --y: 0px; position: absolute; translate: var(--x) var(--y); }
</style>
