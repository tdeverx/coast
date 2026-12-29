<!--
  A soft light that passes through text and icons. Inside a control it follows that control by itself: under a pointer, while it is on, while it is busy.
  Round a whole block it is one light for the block. Only the light moves, never the words, and the glass never sees it.
-->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import { band, follow, onScreen, sweep, type Held } from './shimmer';

  const still = new MediaQuery('(prefers-reduced-motion: reduce), (forced-colors: active)');
  let { on, colour, children }: {
    /** Shines or not, whatever it stands in. Leave it out to follow the control. */
    on?: boolean;
    /** The colour of the light, like one taken from a picture. Without it, the ink's own. */
    colour?: string;
    /** Text and icons, or empty shapes that wait for something. They are drawn twice, so nothing that can be pressed. */
    children: Snippet;
  } = $props();

  let root = $state<HTMLElement>(), near = $state(false), alone = $state(false), shown = $state(false);
  let control = $state.raw<Held>({ over: false, held: false });
  const wants = $derived(!still.current && (on ?? (control.held || control.over)));
  const lit = $derived(near && wants);

  $effect(() => {
    if (!root) return;
    alone = !root.parentElement!.closest('[data-ink]');
    const box = root.closest('button, a, [role="button"]');
    return box ? follow(box, (state) => (control = state)) : undefined;
  });
  // Only while it would shine: a browser looks at everything that is watched with every picture, and most of a page never shines.
  $effect(() => {
    if (!root || !wants) return;
    const stop = onScreen(root, (is) => (near = is));
    return () => { stop(); near = false; };
  });

  let light = $state<HTMLElement>(), box = $state<HTMLElement>();
  $effect(() => {
    if (lit) { shown = true; return; }
    if (!light) return;
    // Fades out where it is, then goes.
    let back = false;
    void Promise.allSettled(light.getAnimations().map((fade) => fade.finished)).then(() => { if (!back) shown = false; });
    return () => { back = true; };
  });
  // Placed once, as it appears. Whatever changes while it is in sight, like the pointer leaving or a press, never moves it.
  $effect(() => { if (light && box) sweep(light, box, untrack(() => on === undefined && !control.held)); });
</script>

<span class="shimmer" data-ink={alone && lit ? 'over' : undefined} bind:this={root}>
  <span class="ink">{@render children()}</span>
  <!-- Always there, so that what comes and goes in it is never news to the glass. -->
  <span class="over" data-lg-ignore aria-hidden="true" inert>
    {#if shown}
      <span class="light" class:lit class:tinted={!!colour} bind:this={light} style:--tint={colour}>
        <span class="band" bind:this={box} style:mask-image={band}><span class="copy">{@render children()}</span></span>
      </span>
    {/if}
  </span>
</span>

<style>
  .shimmer { position: relative; display: grid; width: fit-content; max-width: 100%; min-width: 0; }
  /* Where the light passes there is `--opacity-shimmer` more ink than the level it finds, whichever that is. In a control the level is the control's,
     on its own it steps back to the one for `over` first, so the light makes it whole. */
  /* No wider than there is room, so words that are too long end in dots. */
  .ink { display: grid; grid-template-columns: minmax(0, 1fr); min-width: 0; }
  .over { position: absolute; inset: 0; pointer-events: none; }
  /* Two coats of the same ink, with nothing to blend, which is what makes it cheap to draw. The second fills that share of what the first
     leaves open: the light over the rest. CSS has no way to divide two shares but as the slope of an angle. */
  .light { --lit: tan(atan2(var(--opacity-shimmer), 100% - var(--share))); --lit-quiet: tan(atan2(var(--opacity-shimmer), 100% - var(--share-quiet))); position: absolute; inset: 0; container-type: size; opacity: 0; transition: opacity var(--motion); }
  .lit { opacity: 1; }
  @starting-style { .lit { opacity: 0; } }

  /* A copy of the ink that never moves, and only the light on it does. So it cannot come loose from its ink: two moves that cancel each other
     out are cheaper, but a browser may keep one going while the page is busy and hold the other. */
  .band {
    --lean: atan2(var(--space-gap), var(--size-control));
    --turn: atan2(var(--size-control), var(--space-gap));
    /* One size for a line of text. Over something taller it grows along, so it stays soft. */
    --wide: max(var(--size-control) + var(--size-icon), 100cqh);
    --half: calc(var(--wide) / 2 * cos(var(--lean)));
    --long: calc(var(--wide) + (100cqh + 2 * var(--space-tight)) * tan(var(--lean)));
    position: absolute;
    /* A little larger than the ink, for letters that hang out of their line and words that are longer than their place for a moment. */
    inset: calc(-1 * var(--space-tight)) calc(-1 * var(--space-gap));
    mask-size: var(--long) 100%;
    mask-repeat: no-repeat;
    /* by hand: 30 steps a second. Every step has the whole page drawn anew, and on something this soft more of them can't be seen. */
    animation: pass var(--motion-shimmer) steps(60) infinite;
  }
  @keyframes pass { from { mask-position: calc(var(--space-gap) - var(--long)) 0; } to { mask-position: calc(100% + var(--long) - var(--space-gap)) 0; } }
  .copy {
    position: absolute;
    top: var(--space-tight);
    left: var(--space-gap);
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    width: 100cqw;
    height: 100cqh;
    --share: var(--lit);
    --share-quiet: var(--lit-quiet);
    /* An empty shape has no ink to make whole, so it gets the light itself. */
    --fill-quiet: color-mix(in srgb, var(--ink) var(--opacity-shimmer), transparent);
  }
  /* The light brings its colour into the ink. Worked out one step up, because a name cannot hold itself. */
  .tinted { --lit-ink: color-mix(in srgb, var(--tint) var(--opacity-shimmer), var(--ink)); }
  .tinted .copy { --ink: var(--lit-ink); color: var(--lit-ink); }
</style>
