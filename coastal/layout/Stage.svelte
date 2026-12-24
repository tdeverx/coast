<!-- One thing, the whole screen. The page underneath is out of sight and out of reach. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Plane from '../materials/Plane.svelte';
  import Swap from '../materials/Swap.svelte';
  import { useAside } from './aside.svelte';
  let { art, open = true, ongone, who, children }: {
    /** The picture on it. Another one comes up while the last goes. */
    art?: string;
    /** Brings it in, and out again. What is on it goes out of focus and its picture gives way to the page. To see it come, make it closed first. */
    open?: boolean;
    /** It is out of sight, so take it away. */
    ongone?: () => void;
    /** For a screen where people pick who they are: the name of the one in use. The round picture with that name here is the one from the `Pill`, which flies over when it is `pressed`, and back. */
    who?: string;
    children?: Snippet;
  } = $props();
  const { fade, focus } = useMotion(), aside = useAside();
  let on = $state<HTMLElement>();
  /** The largest one that can be used, for when there is more than one. */
  function seek() {
    const all = who === undefined ? [] : [...(on?.querySelectorAll<HTMLImageElement>('[data-shape="circle"] > img') ?? [])].filter((one) => one.alt === who && [on, null, undefined].includes(one.closest<HTMLElement>('[inert]')));
    aside.whole = all.map((one) => one.parentElement!).sort((a, b) => b.offsetWidth - a.offsetWidth)[0];
  }
  $effect.pre(() => { void [who, open]; seek(); });
  $effect(() => { void [who, open, on]; seek(); });
  $effect(() => () => { aside.whole = undefined; });
  // While it flies there is one of it.
  $effect(() => { const face = aside.whole, gone = aside.away; if (face && gone) { face.style.visibility = 'hidden'; return () => { face.style.removeProperty('visibility'); }; } });
</script>

<Plane past><div class="stage" class:open>
  <div class="under" {@attach fade(() => open, 'refocus', { gone: () => ongone?.() })}><Swap what={art} by="fade">{#snippet children(src)}<img {src} alt="" />{/snippet}</Swap></div>
  <div class="on" inert={!open} bind:this={on} {@attach focus(() => open)}>{@render children?.()}</div>
</div></Plane>

<style>
  .stage { position: absolute; inset: 0; }
  .open { pointer-events: auto; }
  .under, .on { position: absolute; opacity: 0; visibility: hidden; }
  .under { inset: 0; background: var(--canvas); }
  img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; }
  /* What stands on it keeps to the screen. */
  .on { inset: var(--space-section); }
</style>
