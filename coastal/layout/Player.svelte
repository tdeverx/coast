<!--
  The small player. It opens out from behind the pill, which then stands in its corner and goes on as always. Its own corner never moves.
  At rest it hugs the button you need. Pointed at, or tapped, it opens, and the rest comes out of that button.
-->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Button from '../elements/Button.svelte';
  import { clock } from '../elements/note';
  import type { Playing } from '../elements/playing';
  import Surface from '../elements/Surface.svelte';
  import Text from '../elements/Text.svelte';
  import Scrubber from '../elements/Scrubber.svelte';
  import Group from '../materials/Group.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Plane from '../materials/Plane.svelte';
  import Shade from '../materials/Shade.svelte';
  import Swap from '../materials/Swap.svelte';
  import { useWhole } from '../materials/whole.svelte';
  import { provideCorner, type InCorner } from './corner';

  let { playing, shown = true, open = $bindable(false), pinned = $bindable(false), width = $bindable(0), over = $bindable(false), onplay, onskip, onstop, onseek, children }: {
    /** What is playing. Without it there is only the pill. */
    playing?: Playing;
    /** Lets it go back into the pill, like when the side shows what is playing itself. It plays on. */
    shown?: boolean;
    /** Opened out. It does so by itself, under a pointer, a finger or the keyboard. */
    open?: boolean;
    /** Keeps it opened out until it is let go again. */
    pinned?: boolean;
    /** How wide it is with the pill in it when nobody is at it, in px, to pass on to the `Bar` as `leave`. */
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
  /** How far open it is before there is room for what comes out. */
  const ROOM = 0.4;

  let corner = $state.raw<InCorner>({ width: 0, saying: false }), small = $state(false), near = $state(false), grown = $state(false), moving = $state<number>();

  // What was playing stays in sight until it is back in the pill.
  let last = $state.raw<Playing>();
  $effect.pre(() => { if (playing) last = playing; });
  const here = $derived(!!playing && shown), what = $derived(playing ?? last), song = $derived(what?.kind === 'song');
  provideCorner({
    tell(now) { if (now.width !== untrack(() => corner.width) || now.saying !== untrack(() => corner.saying)) corner = now; },
    get full() { return here; },
  });
  $effect(() => { if (!here) open = near = false; else if (pinned) open = true; });
  /** The controls stand beside the pill. When it says something it needs that room: at rest they step aside, opened out they wait at the foot. */
  const rests = $derived(here && !corner.saying), controls = $derived(here && (open || !corner.saying));
  /** Stop and pin have come out. While the pill says something there is no room for them. */
  const opened = $derived(open && grown && rests);
  $effect(() => { over = small && open; });

  // Glass, picture, buttons and pill lift and give as one.
  // Opened out or not, by what it does opened out, or it would shrink back while it opens under the pointer.
  const whole = useWhole(() => here, () => ({ width: sizes.panel, height: song ? 2 * sizes.row + sizes.gap : (sizes.panel * 9) / 16 }));

  let held = false, touched = false, timer: ReturnType<typeof setTimeout> | undefined;
  let sizes = $state.raw({ panel: 0, row: 0, control: 0, nest: 0, gap: 0 });
  const room: Attachment<HTMLElement> = (node) => {
    const screen = node.closest<HTMLElement>('[data-layer]') ?? node;
    const read = () => {
      const style = getComputedStyle(node), size = (name: string) => parseFloat(style.getPropertyValue(name));
      const panel = size('--size-panel');
      small = screen.clientWidth < 2 * panel;
      sizes = { panel: Math.min(panel, screen.clientWidth - 2 * size('--space-edge')), row: size('--height-row'), control: size('--size-control'), nest: size('--space-nest'), gap: size('--space-gap') };
    };
    const watch = new ResizeObserver(read);
    watch.observe(screen);
    return () => watch.disconnect();
  };
  /** How wide the buttons are that it shows at rest. */
  const apart = $derived(small ? sizes.nest : sizes.gap), count = $derived(song && onskip ? 2 : 1);
  const lead = $derived(count * sizes.control + (count - 1) * apart);
  $effect(() => { width = !here ? corner.width : pinned ? sizes.panel : corner.width + lead + apart + 2 * sizes.nest; });
  /** A finger cannot point, so whoever taps the button gets the rest with it. */
  const play = () => { if (touched) open = true; onplay(); };

  /** Opens under a pointer that means it, and gives it a moment to come back. The pill counts too, but not what hangs out of it. */
  const listen: Attachment<HTMLElement> = (node) => {
    const stop = new AbortController(), { signal } = stop;
    const inPill = (event: Event) => !!(event.target as Element).closest('[data-pill]');
    const later = (to: boolean, wait: number) => { clearTimeout(timer); timer = setTimeout(() => { if (here && !held) open = to || pinned; }, wait); };
    const inside = ({ clientX: x, clientY: y }: PointerEvent) => { const box = node.querySelector('.glass')?.getBoundingClientRect(); return !!box && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom; };
    node.addEventListener('pointerover', (event) => { if (event.pointerType === 'touch') return; near = here && inside(event); if (open || !near) clearTimeout(timer); else later(true, 120); }, { signal });
    node.addEventListener('pointerleave', (event) => { if (event.pointerType !== 'touch') { near = false; later(false, 420); } }, { signal });
    node.addEventListener('pointerdown', (event) => { held = true; touched = event.pointerType === 'touch'; }, { signal });
    for (const name of ['pointerup', 'pointercancel'] as const) window.addEventListener(name, (event) => {
      if (!held) return;
      held = false;
      if (event.pointerType !== 'touch' && !node.contains(document.elementFromPoint(event.clientX, event.clientY))) later(false, 420);
    }, { signal });
    window.addEventListener('pointerdown', (event) => { if (!node.contains(event.target as Node)) open = pinned; }, { signal });
    node.addEventListener('focusin', (event) => { if (here && !inPill(event) && (event.target as Element).matches(':focus-visible')) open = true; }, { signal });
    node.addEventListener('focusout', (event) => { if (event.relatedTarget && !node.contains(event.relatedTarget as Node)) open = pinned; }, { signal });
    // Before whatever else closes on Escape.
    window.addEventListener('keydown', (event) => { if (event.key === 'Escape' && open && !pinned) { open = false; event.stopImmediatePropagation(); } }, { signal, capture: true });
    return () => { stop.abort(); clearTimeout(timer); };
  };
</script>

<div class="player" class:small class:song class:skips={count > 1} class:here {@attach room}>
  <div class="hold" data-holds-still={here ? '' : undefined} {@attach whole} {@attach listen} {@attach share('--out', () => here, 'push', { gone: () => { if (!playing) last = undefined; } })} {@attach share('--open', () => open, 'carry', { hear: (share) => { grown = share > ROOM; } })} {@attach share('--rests', () => rests)} {@attach follow('--lead', () => (what && lead) || undefined, 'push')} {@attach follow('--pill', () => corner.width || undefined, 'push')}>
    {#if what}
      <div class="glass" inert={!controls}>
        <Surface material="glass" size="panel" shape="pill" nest holds interactive={false} pointed={near} label={`Playing: ${what.title}`} expanded={open} onclick={() => { open = true; }}>
          <div class="picture" data-corner data-body {@attach fade(() => here)}>
            <div class="film"><Swap id={what.id} what={what.art} by="focus">{#snippet children(art)}<img src={art} alt="" draggable="false" />{/snippet}</Swap></div>
            <div class="dark"><Shade edge="bottom" /></div>
            <div class="tint"></div>
          </div>
        </Surface>
      </div>
      <div class="size"></div>
      <!-- On a sheet of its own, or the glass under it would show the words a second time along its rim. -->
      <Plane>
      <div class="inside" data-corner><div class="more" inert={!open} {@attach fade(() => open && grown)}>
        <div class="line"><Scrubber label={what.title} at={what.at} length={what.length} {onseek} bind:moving /></div>
        <div class="words"><Text>{what.title}</Text><Text role="small" quiet counts>{moving === undefined ? (what.line ?? `${clock(what.length - what.at)} left`) : clock(moving)}</Text></div>
      </div></div>
      <div class="lead" inert={!controls} {@attach fade(() => controls)}>
        <Group material="clear" gap={small ? 'nest' : 'gap'}>
          <Button bare material="clear" icon="pin" label="Keep it open" pressed={pinned} whenOn={{ icon: 'unpin', label: 'Let it close' }} connected={!opened} onclick={() => { pinned = !pinned; }} />
          <Button bare material="clear" icon="stop" label="Stop" connected={!opened} onclick={onstop} />
          <Button bare material="clear" icon={what.paused ? 'play' : 'pause'} label={what.paused ? 'Play' : 'Pause'} onclick={play} />
          {#if song && onskip}<Button bare material="clear" icon="skip" label="Next song" onclick={onskip} />{/if}
        </Group>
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
    /* Shares from 0 to 1: out of the pill, opened out, and showing its controls beside the pill. */
    --out: 0; --open: 0; --rests: 0; --lead: 0px; --pill: 0px;
    --panel: min(var(--size-panel), 100vw - 2 * var(--space-edge));
    --gap: calc(var(--space-nest) * var(--out));
    /* Buttons stand as far from the pill as from each other. */
    --apart: var(--space-gap);
    --foot: calc((1 - var(--rests)) * var(--open));
    /* A film is as high as its picture. A song is as high as its two rows and the line between them. */
    --high: calc(var(--panel) * 9 / 16);
    position: relative;
    flex: none;
    display: grid;
    justify-items: end;
  }
  .small .hold { --apart: var(--space-nest); }
  .song .hold { --high: calc(2 * var(--height-row) + var(--space-gap)); }
  .hold > * { grid-area: 1 / 1; }
  .glass { position: absolute; inset: 0; pointer-events: auto; }
  .glass > :global(.coastal-surface), .glass > :global(.coastal-surface > .inside) { height: 100%; }
  /* The film is set into the glass, which runs round it as a frame. */
  .picture { position: absolute; inset: var(--space-tight); --corner: calc(var(--height-row) / 2 - var(--space-tight)); --side: var(--height-row); overflow: hidden; opacity: 0; visibility: hidden; }
  .film > :global(*) { height: 100%; }
  .picture img { display: block; width: 100%; height: 100%; object-fit: cover; }
  .film, .dark, .tint { position: absolute; inset: 0; }
  /* The picture covers the glass, so it takes the same answer to a pointer as the glass does. */
  .tint { --steps: 0; background: color-mix(in srgb, var(--ink) calc(var(--steps) * var(--opacity-hover)), transparent); transition: background var(--motion); }
  :global([data-answer='1']) .tint { --steps: 1; }
  :global([data-answer='2']) .tint { --steps: 2; }
  :global([data-answer='3']) .tint { --steps: 3; }
  /* From what it is at rest, so it sets off at once and what is in it keeps up. */
  .size {
    --from: calc(2 * var(--gap) + var(--pill) + (var(--lead) + var(--apart)) * var(--rests));
    --low: calc(2 * var(--gap) + var(--size-control));
    width: calc(var(--from) + (var(--panel) - var(--from)) * var(--open));
    height: calc(var(--low) + (var(--high) - var(--low)) * var(--open));
  }
  /* It stands as far from every side as anything nested does, and its corner follows from that. */
  .corner { --outer-corner: calc(var(--height-row) / 2 - var(--gap)); padding: var(--gap); padding-inline-start: max(var(--gap), calc(var(--gap) + (var(--lead) + var(--apart)) * var(--rests) * (1 - var(--open)) + (var(--panel) - var(--pill)) * min(0, var(--open)))); }
  /* One button more comes out from behind the pill as well, while the player makes room for it. */
  .lead {
    --now: var(--size-control);
    position: absolute;
    /* Out from behind the pill to beside it. Opened out it drops to the foot instead, while the pill says something. */
    top: calc(var(--gap) + (var(--high) - var(--height-row)) * var(--foot));
    right: calc(var(--gap) + var(--pill) * (1 - var(--foot)) + (var(--lead) + var(--apart)) * var(--rests) - var(--lead) * (1 - var(--foot)) + var(--lead) - var(--now));
    display: flex;
    opacity: 0;
    visibility: hidden;
  }
  .skips .lead { --now: calc(2 * var(--size-control) + var(--apart)); }
  /* What opens is only there as far as there is room for it. */
  .inside { position: absolute; inset: 0; --corner: calc(var(--height-row) / 2); --side: var(--height-row); overflow: clip; }
  .more { position: absolute; inset: auto var(--space-nest) var(--space-nest); opacity: 0; visibility: hidden; }
  .line { padding-inline: var(--space-nest); margin-block-end: var(--space-tight); }
  .words { display: grid; align-content: center; height: var(--size-control); padding-inline-start: var(--space-nest); margin-inline-end: calc(var(--foot) * (var(--lead) + var(--apart))); }
  .words > :global(*) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
