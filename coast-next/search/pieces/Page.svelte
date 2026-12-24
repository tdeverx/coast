<!-- One line behind a door: a page, or something to do. Nested, so its corner follows the door's. -->
<script lang="ts">
  import Icon from '../../../coastal/elements/Icon.svelte';
  import type { Item } from '../brain/bar.svelte';
  let { item, here = false, lit = false, onclick, onpointermove }: {
    item: Item;
    /** You are on this one now. */
    here?: boolean;
    lit?: boolean; onclick: () => void; onpointermove?: () => void;
  } = $props();
</script>

<button type="button" id="bar-{item.id}" role="option" aria-selected={lit} aria-current={here ? 'page' : undefined} class:here class:lit {onclick} {onpointermove}>
  <Icon name={item.icon} /><span>{item.name}</span>{#if item.note}<em>{item.note}</em>{/if}
</button>

<style>
  button { display: flex; align-items: center; gap: var(--space-nest); height: var(--size-control); padding: 0 var(--space-nest); border: 0; --corner: calc(var(--radius) - var(--space-nest)); border-radius: var(--corner); background: none; color: var(--muted); font: var(--text-body); text-align: left; cursor: pointer; transition: background var(--motion), color var(--motion); }
  span { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  em { font: var(--text-small); }
  .here, .lit { color: var(--ink); }
  .lit { background: var(--fill-hover); }
</style>
