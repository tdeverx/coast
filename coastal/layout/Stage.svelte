<!--
  One thing, the whole screen. The page underneath is out of sight and out of reach. It is dark on a light page too.
  What an app draws itself, like a book in 3D, gets an element of its own there. It may start as something on the page, so the dark comes up behind it, and leaves before it is back.
-->
<script lang="ts">
  import { unbroken } from '../materials/unbroken';
  import { onMount, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Button from '../elements/Button.svelte';
  import { light } from '../materials/light.svelte';
  import { scheme } from '../tokens/root';
  import { useMotion } from '../materials/linked.svelte';
  import Plane from '../materials/Plane.svelte';
  import Swap from '../materials/Swap.svelte';
  import { useMaterialScene } from '../materials/liquid-glass/scene-context';
  import { useAside } from './aside.svelte';
  import { handKeys } from './keyboard';
  let { art, open = true, ongone, who, label, draw, rests, light: paper = false, aside = false, onaside, onclose, controls = true, over, children }: {
    /** A picture that fills it. Another one comes up while the last goes. */
    art?: string;
    /** Someone wants it there. Take it off the stage once it has left: `ongone` says when, or whatever it draws. To see it come, make it closed first. */
    open?: boolean;
    /** It is out of sight, so take it away. Not with `draw`, which knows that itself. */
    ongone?: () => void;
    /** For a screen where people pick who they are: the name of the one in use. The round picture with that name here is the one from the `Pill`, which flies over when it is `pressed`, and back. */
    who?: string;
    /** What is drawn, for a screen reader. */
    label?: string;
    /** Draws into an element as large as the screen, and gives back what clears it up. */
    draw?: Attachment<HTMLElement>;
    /** Another value every time what is drawn comes to rest, so glass over it looks at it again. In between it costs nothing. */
    rests?: unknown;
    /** What is drawn is as light as paper, so all glass keeps a shade in it. */
    light?: boolean;
    /** The side is open beside it. */
    aside?: boolean;
    /** Hears how much of the side is there, from 0 to 1, with every step, so what is drawn makes room along with it. */
    onaside?: (share: number) => void;
    /** Back to the page. It puts the button for it in the corner. */
    onclose?: () => void;
    /** Lets that button step aside. */
    controls?: boolean;
    /** A page of its own over all of it, which scrolls, like everything there is to jump to. It comes into focus over what is drawn, and out of it once this is gone. */
    over?: Snippet;
    children?: Snippet;
  } = $props();
  const { fade, focus, share } = useMotion(), scene = useMaterialScene(), side = useAside();
  $effect(() => { if (paper && open) return light.stand(); });
  // What has the whole screen is dark round it, by day too.
  $effect.pre(() => { if (open) return scheme.film(); });
  let last = $state.raw<Snippet>();
  $effect.pre(() => { if (over) last = over; });
  // What is there from the start does not come in. What is drawn does, from wherever it was on the page.
  let up = $state(false), element = $state<HTMLElement>();
  $effect(() => { void rests; const canvas = element?.querySelector('canvas'); if (canvas) scene?.()?.invalidate(canvas); });
  onMount(() => { up = true; if (!draw) return; const before = document.activeElement as HTMLElement | null; handKeys(() => element, () => open); return () => handKeys(() => before ?? undefined); });
  let on = $state<HTMLElement>();
  /** The largest one that can be used, for when there is more than one. */
  function seek() {
    const all = who === undefined ? [] : [...(on?.querySelectorAll<HTMLImageElement>('[data-shape="circle"] > img') ?? [])].filter((one) => one.alt === who && [on, null, undefined].includes(one.closest<HTMLElement>('[inert]')));
    side.whole = all.map((one) => one.parentElement!).sort((a, b) => b.offsetWidth - a.offsetWidth)[0];
  }
  $effect.pre(() => { void [who, open]; seek(); });
  $effect(() => { void [who, open, on]; seek(); });
  $effect(() => () => { side.whole = undefined; });
  // While it flies there is one of it.
  $effect(() => { const face = side.whole, gone = side.away; if (face && gone) { face.style.visibility = 'hidden'; return () => { face.style.removeProperty('visibility'); }; } });
</script>

<Plane past><div class="stage" class:open={open || !!draw}>
  {#if draw}<div class="behind" {@attach fade(() => up && open, 'refocus')}></div>
  {:else}<div class="behind" {@attach fade(() => open, 'refocus', { gone: () => ongone?.() })}><Swap what={art} by="fade">{#snippet children(src)}<img data-cover="out" {@attach unbroken} {src} alt="" />{/snippet}</Swap></div>{/if}
  <div class="on" class:leaves={!draw} inert={!open && !draw} bind:this={on} {@attach draw ? undefined : focus(() => open)}>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex (it takes the keyboard when it opens, for the keys of the app) -->
    {#if draw}<div class="own" role="group" aria-label={label} tabindex="-1" bind:this={element} {@attach share('--aside', () => aside, 'push', { hear: (share) => onaside?.(Math.max(0, share)) })} {@attach draw}></div>{/if}
    {@render children?.()}
  </div>
</div></Plane>
<!-- On a sheet of its own, or all glass over it would only see the dark under it. -->
{#if over || last}<Plane><div class="over" inert={!over} {@attach focus(() => !!over, 'refocus', { gone: () => { if (!over) last = undefined; } })}>{@render (over ?? last)?.()}</div></Plane>{/if}
{#if onclose}<Plane><div class="corner" inert={!up || !open || !controls} {@attach focus(() => up && open && controls)}><Button bare material="clear" icon="down" label="Back to the page" onclick={onclose} /></div></Plane>{/if}

<style>
  .stage { position: absolute; inset: 0; }
  .open { pointer-events: auto; }
  .behind { position: absolute; inset: 0; background: var(--canvas); opacity: 0; visibility: hidden; }
  /* What stands on it keeps to the screen. */
  .on, .own { position: absolute; inset: var(--space-section); }
  .leaves { opacity: 0; visibility: hidden; }
  .own { inset: 0; outline: none; touch-action: none; }
  .over { position: absolute; inset: 0; overflow: hidden auto; overscroll-behavior: contain; scrollbar-width: none; background: var(--canvas); pointer-events: auto; opacity: 0; visibility: hidden; }
  .corner { position: absolute; top: calc(var(--space-edge) + var(--outer-head, 0px)); left: var(--space-edge); pointer-events: auto; opacity: 0; visibility: hidden; }
</style>
