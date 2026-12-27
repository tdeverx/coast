<!--
  One thing, the whole screen. The page underneath is out of sight and out of reach.
  What an app draws itself, like a book in 3D, gets an element of its own there. It may start as something on the page, so the dark comes up behind it, and leaves before it is back.
-->
<script lang="ts">
  import { unbroken } from '../materials/unbroken';
  import { onMount, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Button from '../elements/Button.svelte';
  import { light } from '../materials/light.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Plane from '../materials/Plane.svelte';
  import { useMaterialScene } from '../materials/liquid-glass/scene-context';
  import { handKeys } from './keyboard';
  let { art, open = true, label, draw, rests, light: paper = false, aside = false, onaside, onclose, controls = true, over, children }: {
    /** A picture that fills it. */
    art?: string;
    /** Someone wants it there. Take it off the stage once whatever it draws has left. */
    open?: boolean;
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
  const { fade, focus, share } = useMotion(), scene = useMaterialScene();
  $effect(() => { if (paper && open) return light.stand(); });
  let last = $state.raw<Snippet>();
  $effect.pre(() => { if (over) last = over; });
  // What is there from the start does not come in. What is drawn does, from wherever it was on the page.
  let up = $state(false), element = $state<HTMLElement>();
  $effect(() => { void rests; const canvas = element?.querySelector('canvas'); if (canvas) scene?.()?.invalidate(canvas); });
  onMount(() => { up = true; if (!draw) return; const before = document.activeElement as HTMLElement | null; handKeys(() => element, () => open); return () => handKeys(() => before ?? undefined); });
</script>

<Plane past><div class="stage" class:drawn={!!draw}>
  {#if draw}<div class="behind" {@attach fade(() => up && open, 'refocus')}></div>{/if}
  {#if art}<img {@attach unbroken} src={art} alt="" />{/if}
  <div class="on">
    <!-- svelte-ignore a11y_no_noninteractive_tabindex (it takes the keyboard when it opens, for the keys of the app) -->
    {#if draw}<div class="own" role="group" aria-label={label} tabindex="-1" bind:this={element} {@attach share('--aside', () => aside, 'push', { hear: (share) => onaside?.(Math.max(0, share)) })} {@attach draw}></div>{/if}
    {@render children?.()}
  </div>
</div></Plane>
{#if over || last}<div class="over" inert={!over} {@attach focus(() => !!over, 'refocus', { gone: () => { if (!over) last = undefined; } })}>{@render (over ?? last)?.()}</div>{/if}
{#if onclose}<Plane><div class="corner" inert={!up || !open || !controls} {@attach focus(() => up && open && controls)}><Button bare material="clear" icon="down" label="Back to the page" onclick={onclose} /></div></Plane>{/if}

<style>
  .stage { position: absolute; inset: 0; pointer-events: auto; background: var(--canvas); }
  .drawn { background: none; }
  .behind { position: absolute; inset: 0; background: var(--canvas); opacity: 0; visibility: hidden; }
  img { display: block; width: 100%; height: 100%; object-fit: cover; }
  /* What stands on it keeps to the screen. */
  .on, .own { position: absolute; inset: var(--space-section); }
  .own { inset: 0; outline: none; touch-action: none; }
  .over { position: absolute; inset: 0; overflow: hidden auto; overscroll-behavior: contain; scrollbar-width: none; background: var(--canvas); pointer-events: auto; opacity: 0; visibility: hidden; }
  .corner { position: absolute; top: var(--space-edge); left: var(--space-edge); pointer-events: auto; opacity: 0; visibility: hidden; }
</style>
