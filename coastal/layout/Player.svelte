<!--
  The small player. It opens out from behind the pill and wraps round it. The pill never moves, and goes on as always.
  At rest it is a window on the picture and the button you need. Pointed at, or tapped, it opens and says the rest.
-->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Icon from '../elements/Icon.svelte';
  import { clock } from '../elements/note';
  import type { Playing } from '../elements/playing';
  import Surface from '../elements/Surface.svelte';
  import Text from '../elements/Text.svelte';
  import Timeline from '../elements/Timeline.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Plane from '../materials/Plane.svelte';
  import Shade from '../materials/Shade.svelte';
  import Swap from '../materials/Swap.svelte';
  import Stack from './Stack.svelte';
  import { provideCorner, type InCorner } from './corner';

  let { playing, shown = true, open = $bindable(false), width = $bindable(0), over = $bindable(false), onplay, onskip, onstop, onseek, children }: {
    /** What is playing. Without it there is only the pill. */
    playing?: Playing;
    /** Lets it go back into the pill, like when the side shows what is playing itself. It plays on. */
    shown?: boolean;
    /** Opened out. It does so by itself, under a pointer, a finger or the keyboard. */
    open?: boolean;
    /** How wide it is at rest with the pill in it, in px, to pass on to the `Bar` as `leave`. */
    width?: number;
    /** On a small screen, opened out it takes the whole width: let what else is up there step aside. */
    over?: boolean;
    /** Plays or pauses. */
    onplay: () => void;
    /** On to the next one. Only for a song. */
    onskip?: () => void;
    onstop: () => void;
    /** Go there, in seconds. */
    onseek: (seconds: number) => void;
    /** The `Pill`. */
    children: Snippet;
  } = $props();
  const { fade, follow, share } = useMotion();

  let corner = $state.raw<InCorner>({ width: 0, saying: false }), small = $state(false), lifted = $state(false), moving = $state<number>();
  provideCorner({ tell(now) { if (now.width !== untrack(() => corner.width) || now.saying !== untrack(() => corner.saying)) corner = now; } });

  // What was playing stays in sight until it is back in the pill.
  let last = $state.raw<Playing>();
  $effect.pre(() => { if (playing) last = playing; });
  const here = $derived(!!playing && shown), what = $derived(playing ?? last), song = $derived(what?.kind === 'song');
  $effect(() => { if (!here) open = false; });
  /** The controls stand beside the pill. When it says something it needs that room: at rest they step aside, opened out they wait at the foot. */
  const rests = $derived(here && !corner.saying), controls = $derived(here && (open || !corner.saying));
  $effect(() => { over = small && open; });

  // Only the player bounces when it opens or closes. The pill stands still in it.
  let body = $state<HTMLElement>();
  const glass = () => body?.firstElementChild;

  let lead = $state(0), held = false, timer: ReturnType<typeof setTimeout> | undefined;
  const space = (node: HTMLElement, name: 'nest' | 'gap') => parseFloat(getComputedStyle(node).getPropertyValue(`--space-${name}`));
  const room: Attachment<HTMLElement> = (node) => {
    const screen = node.closest<HTMLElement>('[data-layer]') ?? node;
    const read = () => { small = screen.clientWidth < 2 * parseFloat(getComputedStyle(node).getPropertyValue('--size-panel')); };
    const watch = new ResizeObserver(read);
    watch.observe(screen);
    return () => watch.disconnect();
  };
  /** How much room the window and the buttons take beside the pill. */
  const measure: Attachment<HTMLElement> = (node) => {
    const watch = new ResizeObserver(() => { lead = node.offsetWidth; });
    watch.observe(node);
    return () => watch.disconnect();
  };
  const total: Attachment<HTMLElement> = (node) => { width = corner.width + (here ? lead + space(node, 'nest') + space(node, small ? 'nest' : 'gap') : 0); };

  /** Opens under a pointer that means it, and gives it a moment to come back. What the pill does is up to the pill. */
  const listen: Attachment<HTMLElement> = (node) => {
    const stop = new AbortController(), { signal } = stop;
    const inPill = (event: Event) => !!(event.target as Element).closest('[data-pill]');
    const later = (to: boolean, wait: number) => { clearTimeout(timer); timer = setTimeout(() => { if (here && !held) open = to; }, wait); };
    node.addEventListener('pointerover', (event) => { if (event.pointerType === 'touch') return; lifted = inPill(event); if (open) clearTimeout(timer); else if (inPill(event)) clearTimeout(timer); else later(true, 120); }, { signal });
    node.addEventListener('pointerleave', (event) => { lifted = false; if (event.pointerType !== 'touch') later(false, 420); }, { signal });
    node.addEventListener('pointerdown', () => { held = true; }, { signal });
    for (const name of ['pointerup', 'pointercancel'] as const) window.addEventListener(name, (event) => {
      if (!held) return;
      held = false;
      if (event.pointerType !== 'touch' && !node.contains(document.elementFromPoint(event.clientX, event.clientY))) later(false, 420);
    }, { signal });
    window.addEventListener('pointerdown', (event) => { if (!node.contains(event.target as Node)) open = false; }, { signal });
    node.addEventListener('focusin', (event) => { if (here && !inPill(event) && (event.target as Element).matches(':focus-visible')) open = true; }, { signal });
    node.addEventListener('focusout', (event) => { if (event.relatedTarget && !node.contains(event.relatedTarget as Node)) open = false; }, { signal });
    // Before whatever else closes on Escape.
    window.addEventListener('keydown', (event) => { if (event.key === 'Escape' && open) { open = false; event.stopImmediatePropagation(); } }, { signal, capture: true });
    return () => { stop.abort(); clearTimeout(timer); };
  };
</script>

<div class="player" class:small class:song {@attach room}>
  <div class="hold" {@attach listen} {@attach total} {@attach share('--out', () => here, 'push', { gone: () => { if (!playing) last = undefined; } })} {@attach share('--open', () => open, 'push', { glass })} {@attach share('--rests', () => rests)} {@attach share('--lift', () => lifted && here)} {@attach follow('--lead', () => lead, 'push')} {@attach follow('--pill', () => corner.width, 'push')}>
    {#if what}
      <div class="glass" bind:this={body}>
        <Surface material="glass" size="panel" shape="pill" nest interactive>
          <div class="picture" data-corner data-body {@attach fade(() => here)}>
            <Swap id={what.id} what={what.art} by="focus">{#snippet children(art)}<img src={art} alt="" draggable="false" />{/snippet}</Swap>
            <div class="dark"><Shade edge="bottom" /></div>
          </div>
        </Surface>
      </div>
      <button class="window" type="button" aria-label={`Playing: ${what.title}`} aria-expanded={open} inert={!controls} onclick={() => { open = true; }}></button>
      <div class="size"></div>
      <!-- On a sheet of its own, or the glass under it would show the words a second time along its rim. -->
      <Plane>
      <div class="inside" data-corner><div class="more" inert={!open} {@attach fade(() => open)}>
        <div class="line"><Timeline label={what.title} at={what.at} length={what.length} {onseek} bind:moving /></div>
        <div class="words"><Text>{what.title}</Text><Text role="small" quiet counts>{moving === undefined ? (what.line ?? `${clock(what.length - what.at)} left`) : clock(moving)}</Text></div>
      </div></div>
      <div class="stop" inert={!open} {@attach fade(() => open)}><Surface material="clear" shape="circle" label="Stop" onclick={onstop}><Icon name="stop" /></Surface></div>
      <div class="lead" {@attach measure} inert={!controls} {@attach fade(() => controls)}>
        <i></i>
        <Stack across gap={small ? 'nest' : 'gap'}>
          <Surface material="clear" shape="circle" label={what.paused ? 'Play' : 'Pause'} onclick={onplay}><Swap what={what.paused ? 'play' : 'pause'}>{#snippet children(name)}<Icon {name} />{/snippet}</Swap></Surface>
          {#if song && onskip}<Surface material="clear" shape="circle" label="Next song" onclick={onskip}><Icon name="skip" /></Surface>{/if}
        </Stack>
      </div>
      </Plane>
    {/if}
    <!-- Last, so everything comes out from behind it. -->
    <div class="corner" data-pill>{@render children()}</div>
  </div>
</div>

<style>
  .player { position: absolute; inset: 0 0 auto; display: flex; justify-content: flex-end; padding: var(--space-edge); pointer-events: none; }
  .hold {
    /* Shares from 0 to 1: out of the pill, opened out, showing its controls beside the pill, and lifted along with it. */
    --out: 0; --lift: 0; --open: 0; --rests: 0; --lead: 0px; --pill: 0px;
    --panel: min(var(--size-panel), 100vw - 2 * var(--space-edge));
    --gap: calc(var(--space-nest) * var(--out));
    /* Buttons stand as far apart as beside the pill, so nothing touches when it lifts. */
    --apart: var(--space-gap);
    --foot: calc((1 - var(--rests)) * var(--open));
    /* A film is as high as its picture. A song is as high as its two rows and the line between them. */
    --high: calc(var(--panel) * 9 / 16);
    position: relative;
    /* It wraps round the pill, which stays where it always is, in line with the search. */
    margin: calc(-1 * var(--gap));
    flex: none;
    display: grid;
    justify-items: end;
  }
  .small .hold { --apart: var(--space-nest); }
  .song .hold { --high: calc(2 * var(--height-row) + var(--space-gap)); }
  .hold > * { grid-area: 1 / 1; }
  /* The pill lifts under a pointer. What holds it gives it that much room, or the pill would stand on its rim. */
  .glass { position: absolute; inset: calc(-1 * var(--space-tight) * var(--lift)); pointer-events: auto; }
  .glass > :global(.coastal-surface), .glass > :global(.coastal-surface > .inside) { height: 100%; }
  /* The film is set into the glass, which runs round it as a frame. */
  .picture { position: absolute; inset: var(--space-tight); --corner: calc(var(--height-row) / 2 - var(--space-tight)); --side: var(--height-row); overflow: hidden; opacity: 0; visibility: hidden; }
  .picture img { display: block; width: 100%; height: 100%; object-fit: cover; }
  .dark { position: absolute; inset: 0; }
  .window { position: absolute; inset: 0; padding: 0; border: 0; border-radius: var(--radius-round); background: none; pointer-events: auto; cursor: pointer; }
  .size { width: calc((var(--panel) + 2 * var(--space-nest)) * var(--open)); height: calc(var(--high) * var(--open)); }
  /* It stands as far from every side as anything nested does, and its corner follows from that. */
  .corner { --outer-corner: calc(var(--height-row) / 2 - var(--gap)); padding: var(--gap); padding-inline-start: max(var(--gap), calc(var(--gap) + (var(--lead) + var(--apart)) * var(--rests) * (1 - var(--open)))); }
  .lead {
    position: absolute;
    /* Out from behind the pill to beside it. Opened out it drops to the foot instead, while the pill says something. */
    top: calc(var(--space-nest) + (var(--high) - var(--height-row)) * var(--foot));
    right: calc(var(--gap) + var(--pill) * (1 - var(--foot)) + (var(--lead) + var(--apart)) * var(--rests) - var(--lead) * (1 - var(--foot)) + (var(--size-control) + var(--apart)) * var(--foot));
    display: flex;
    opacity: 0;
    visibility: hidden;
  }
  /* The part of the picture that is left free at rest. */
  .lead > i { width: calc(var(--size-control) + var(--apart)); }
  /* Away from the rest, where nobody lands on it by pointing at the picture. */
  .stop { position: absolute; bottom: var(--space-nest); right: var(--space-nest); opacity: 0; visibility: hidden; }
  /* What opens is only there as far as there is room for it. */
  .inside { position: absolute; inset: 0; --corner: calc(var(--height-row) / 2); --side: var(--height-row); overflow: clip; }
  .more { position: absolute; inset: auto var(--space-nest) var(--space-nest); opacity: 0; visibility: hidden; }
  .line { padding-inline: var(--space-nest); margin-block-end: var(--space-tight); }
  .words { display: grid; align-content: center; height: var(--size-control); padding-inline-start: var(--space-nest); margin-inline-end: calc((1 + var(--foot)) * (var(--size-control) + var(--apart))); }
  .song .words { margin-inline-end: calc((1 + 2 * var(--foot)) * (var(--size-control) + var(--apart))); }
  .words > :global(*) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
