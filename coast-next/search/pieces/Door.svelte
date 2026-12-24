<!-- A picture you go through. Shut it is one row high. Open it shows more of itself, and what is behind it. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Icon, { type IconName } from '../../../coastal/elements/Icon.svelte';
  import Text from '../../../coastal/elements/Text.svelte';
  import Shade from '../../../coastal/materials/Shade.svelte';
  import { useMotion } from './motion.svelte';
  const { grows } = useMotion();
  let { id, name, note, icon, art, open = false, lit = false, onclick, onpointermove, children }: {
    id: string; name: string; note?: string; icon: IconName; art?: string; open?: boolean;
    /** The one the keys are on. */
    lit?: boolean;
    onclick: () => void; onpointermove?: () => void;
    /** What is behind it. */
    children?: Snippet;
  } = $props();
  let element = $state<HTMLElement>();
  grows(() => element, () => open);
</script>

<section bind:this={element} class:open class:lit>
  {#if art}<img src={art} alt="" />{/if}
  <Shade edge="left" />{#if note}<Shade edge="right" />{/if}
  {#if open}<Shade edge="bottom" solid />{/if}
  <button class="head" type="button" id="bar-{id}" role="option" aria-selected={lit} aria-expanded={children ? open : undefined} {onclick} {onpointermove}>
    <Icon name={icon} /><span class="name"><Text role="title">{name}</Text></span>{#if note}<span class="note"><Text role="small">{note}</Text></span>{/if}
  </button>
  {#if open && children}<div class="behind">{@render children()}</div>{/if}
</section>

<style>
  section { position: relative; display: grid; grid-template-columns: minmax(0, 1fr); align-content: space-between; flex: none; min-height: var(--height-row); border-radius: var(--radius); background: var(--fill-quiet); overflow: hidden; pointer-events: auto; }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .head { position: relative; display: flex; align-items: center; gap: var(--space-nest); width: 100%; height: var(--height-row); padding: 0 var(--space-gap); border: 0; background: none; color: var(--ink); text-align: left; cursor: pointer; outline-offset: calc(-1 * var(--size-line)); transition: background var(--motion); }
  .name { min-width: 0; flex: 1; }
  .name > :global(.text) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .lit > .head { background: var(--fill-hover); }
  .open > .head { background: none; }
  .behind { position: relative; display: grid; grid-template-columns: minmax(0, 1fr); padding: var(--size-control) var(--space-nest) var(--space-nest); }
  @media (hover: hover) { section:not(.open) > .head:hover { background: var(--fill-hover); } }
</style>
