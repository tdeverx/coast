<!--
  The small player. It opens out from behind the pill, which then stands in its corner and goes on as always. Its own corner never moves.
  Pinned, as it starts, it stays opened out. Let go, it is only a frame round the pill until someone points at it or taps it.
  Opened out it can be dragged away from the pill, to either side of the screen, and stays there by itself until it is dropped near the pill again.
-->
<script lang="ts">
  import { unbroken } from '../materials/unbroken';
  import { untrack, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Button from '../elements/Button.svelte';
  import { hops, left, place as said, type Playing } from '../elements/playing';
  import Surface from '../elements/Surface.svelte';
  import Text from '../elements/Text.svelte';
  import Scrubber from '../elements/Scrubber.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Plane from '../materials/Plane.svelte';
  import Shade from '../materials/Shade.svelte';
  import Shimmer from '../effects/Shimmer.svelte';
  import Sky from '../effects/Sky.svelte';
  import Mirror from '../elements/Mirror.svelte';
  import Swap from '../materials/Swap.svelte';
  import Themed from '../materials/Themed.svelte';
  import { useWhole } from '../materials/whole.svelte';
  import { useAfloat } from './afloat.svelte';
  import { useAside } from './aside.svelte';
  import { provideCorner, type InCorner } from './corner';
  import { useDialogs } from './dialogs.svelte';
  import { flies, through, useFlight } from './flight.svelte';
  import { pressed } from './keyboard';
  import { useAnyMenu } from './menus.svelte';
  import { resized } from '../materials/resized';
  import { screen } from '../tokens/screen';
  import { waits } from '../tokens/hands';

  let { playing, shown = true, aside: besides = false, open = $bindable(false), pinned = $bindable(true), lasting = false, above = 0, width = $bindable(0), over = $bindable(false), host, onplay, onskip, onstop, onseek, onfull, onmute, onaloft, aloft = false, keys = false, reel, children }: {
    /** What is playing. Without it there is only the pill. */
    playing?: Playing;
    /** Lets it go back into the pill, like when the side shows what is playing itself. It plays on. */
    shown?: boolean;
    /** The side is open: it moves over to the left of it, opened out and without the pill, which is over there. Without room for both it goes back into the pill. */
    aside?: boolean;
    /** Opened out. It does so by itself, under a pointer, a finger or the keyboard. */
    open?: boolean;
    /** Keeps it opened out until it is let go. On a small screen it would cover what else is up there, so there it only stays with `lasting`. */
    pinned?: boolean;
    /** On a small screen too it stays opened out while it is pinned, for as long as this is on, like during the credits. */
    lasting?: boolean;
    /** Dragged away, it leaves this much free at the foot of the screen, in px, like what the bar of a page takes. */
    above?: number;
    /** How wide it is with the pill in it when nobody is at it, in px, to pass on to the `Dock` along the top as `leave`. */
    width?: number;
    /** On a small screen, opened out it takes the whole width: let what else is up there step aside. */
    over?: boolean;
    /** Someone else has the controls, by name: there is nothing to play, pause or go along the line with, so those are not there. */
    host?: string;
    /** Plays or pauses. */
    onplay: () => void;
    /** On to the next one. Only for a song. */
    onskip?: () => void;
    onstop: () => void;
    /** Go there, in seconds. */
    onseek: (seconds: number) => void;
    /** Pressing its picture asks for the whole screen, for a `FullPlayer`. Opened out only, as the first tap opens it. */
    onfull?: () => void;
    /** Its sound off and on again, for its key. */
    onmute?: () => void;
    /** Into a window of its own and back, see `Aloft`. With it a film has a button for that, before the one to stop, and its key. Leave it out where the browser can't. */
    onaloft?: () => void;
    /** It is in that window now, so its button is on. */
    aloft?: boolean;
    /** What plays listens to the keyboard wherever that is on the page, with the keys of a `FullPlayer`. Leave it off while something else needs them. */
    keys?: boolean;
    /** The film itself, from a `Reel`. It then moves in the frame, over its still. */
    reel?: HTMLVideoElement;
    /** The `Pill`. */
    children: Snippet;
  } = $props();
  const { fade, follow, share } = useMotion(), flight = useFlight(), aside = useAside(), menu = useAnyMenu(), dialogs = useDialogs();
  const SIDES = ['left', 'top', 'width', 'height'] as const;
  /** How far open it is before there is room for what comes out. by hand: measured: there the frame is wider than what comes out */
  const ROOM = { high: 0.4, low: 0.7 };
  /** Less of it than this is only the light along its rim, a line. by hand: a share of its height */
  const FLAT = 0.02;

  let corner = $state.raw<InCorner>({ width: 0, saying: false, gone: false }), small = $state(false), near = $state(false), grown = $state(false), moving = $state<number>(), flat = $state(false), inside = $state(true);
  let sizes = $state.raw({ panel: 0, row: 0, nest: 0, gap: 0, edge: 0, tight: 0, control: 0, screen: 0, tall: 0 });

  // What was playing stays in sight until it is back in the pill.
  let last = $state.raw<Playing>();
  $effect.pre(() => { if (playing) last = playing; });
  const here = $derived(!!playing && shown && !flight.open && !(besides && screen.narrow)), beside = $derived(here && besides), what = $derived(playing ?? last), song = $derived(what?.kind === 'song'), book = $derived(what?.kind === 'book'),
    /** Only a film has something to watch, so only that is as high as its picture. */
    low = $derived(song || book);
  /** Only a film has a picture to put in a window of its own. */
  const flips = $derived(what?.kind === 'film' ? onaloft : undefined);
  /** Back in the pill it stands exactly behind it, where nobody sees it. So it is not drawn there, or it would be drawn anew with every picture of a film. It is there again before it sets off. */
  const idle = $derived(!here && inside && !flies(flight.out));
  provideCorner({
    tell(now) { if (now.width !== untrack(() => corner.width) || now.saying !== untrack(() => corner.saying) || now.gone !== untrack(() => corner.gone)) corner = now; },
    get full() { return here && !apart; },
  });
  $effect(() => { if (!here) open = near = false; else if (stays) open = true; });
  // What went wrong is not left for someone to find: it opens out and says so, also where it is only a frame round the pill.
  const amiss = $derived(here && !!playing?.wrong && sizes.panel > 0);
  $effect(() => { if (amiss) open = true; });
  /** Dragged away from the pill it stands by itself, and so it does beside the side. */
  const afloat = useAfloat({
    may: () => opened, there: () => here, near: () => sizes.panel / 2, from: () => (beside ? undefined : pill),
    home: () => (beside ? -(sizes.panel + sizes.edge) : 0),
    // As far from the edges as everything. On the right it stands beside the side or its strip, and never lower than what is at the foot, or as high as the pill.
    room: () => { const { panel, edge, gap, row, control, screen, tall } = sizes; return panel ? { left: panel + 2 * edge - screen, right: beside ? -(panel + edge) : aside.rail ? -(edge + control) : 0, top: row + gap, bottom: tall - edge - large().height - Math.max(edge, above ? above + gap : 0) } : undefined; },
  });
  const floats = $derived(afloat.apart), apart = $derived(beside || floats);
  /** Only a tap opens it, for as long as someone is at it. */
  const loose = $derived(small && !lasting && !floats);
  const stays = $derived(here && (pinned || apart) && !loose && sizes.panel > 0);
  // by hand: a film is 16 by 9, like --shape-wide
  $effect(() => { aside.past = !here || apart ? 0 : sizes.edge + (!stays ? sizes.row : low ? 2 * sizes.row + sizes.gap : (sizes.panel * 9) / 16); return () => { aside.past = 0; }; });
  /** There is room for what is in it. The pin makes way while the pill says something. */
  const opened = $derived(open && grown), pin = $derived(opened && (floats || (!loose && !beside && !corner.saying)));
  $effect(() => { over = small && open && !floats; });
  $effect(() => { if (loose) open = false; });

  // Glass, picture, buttons and pill lift and give as one.
  // Opened out or not, by what it does opened out, or it would shrink back while it opens under the pointer. by hand: a film is 16 by 9
  const large = () => ({ width: sizes.panel, height: low ? 2 * sizes.row + sizes.gap : (sizes.panel * 9) / 16 });
  const whole = useWhole(() => here && !apart, large);
  // By itself it is without the pill, and beside the side the buttons of that have taken its place. They answer for themselves.
  const lone = useWhole(() => apart, large);

  /** The same keys as on the whole screen. What has a menu, a dialog or a field open has them first, and a book has none. */
  function key(event: KeyboardEvent) {
    if (!keys || !playing || !here || book || menu() || dialogs?.top) return;
    const { at, length } = playing, go = (by: number) => onseek(Math.min(length, Math.max(0, at + by)));
    pressed(event, { m: onmute, p: onaloft, f: onfull, ...(!host && { ' ': onplay, k: onplay, ArrowLeft: () => go(-hops.back), ArrowRight: () => go(hops.on) }) });
  }

  let stand = $state<HTMLElement>(), picture = $state<HTMLElement>(), film = $state<HTMLElement>();
  /** All there, and held there, so it does not come or go by itself meanwhile. by hand: as good as all of it */
  const HELD = 0.9999;
  /** Goes up whenever the frame moves. */
  let stirs = $state(0);
  const stir = () => { stirs = untrack(() => stirs) + 1; };
  // While the picture flies, what is in the frame is that picture where it is. After everything has moved, so the two never differ.
  $effect(() => {
    void stirs;
    if (!film || !picture || !flies(flight.out)) return;
    const large = flight.large?.(), frame = picture.getBoundingClientRect();
    if (!large?.width || !frame.width) return;
    const spot = through(large, frame, frame.width / picture.offsetWidth);
    for (const name of SIDES) film.style.setProperty(`--${name}`, `${spot[name].toFixed(2)}px`);
    film.toggleAttribute('data-flies', true);
  });
  $effect(() => { if (!flies(flight.out)) film?.removeAttribute('data-flies'); });
  /** Where the picture is, for the full player, which it goes over to. Coming back, it is where it will be, as the frame still has to open. */
  $effect(() => {
    if (!sizes.panel) return;
    const place = (back: boolean) => {
      if (!back) { const box = picture?.getBoundingClientRect(); return box?.width ? box : undefined; }
      const { panel, row, nest, gap, edge, tight, screen } = sizes, { x, y } = afloat.place, stands = !!y || ((pinned || besides) && !loose), wide = stands ? panel : corner.width + 2 * nest;
      // by hand: a film is 16 by 9
      const high = !stands ? row : low ? 2 * row + gap : (panel * 9) / 16;
      return { left: screen - edge + x - wide + tight, top: edge + y + tight, width: wide - 2 * tight, height: high - 2 * tight };
    };
    flight.place = place;
    return () => { if (flight.place === place) flight.place = undefined; };
  });
  /** The glass of the pill itself, not of what hangs out of it. */
  const pill = $derived(stand?.querySelector('[data-lg-whole]')?.closest('[data-coast-liquid-material]'));

  let hold = $state<HTMLElement>();
  let held = false, touched = false, timer: ReturnType<typeof setTimeout> | undefined;
  const room: Attachment<HTMLElement> = (node) => {
    const screen = node.closest<HTMLElement>('[data-layer]') ?? node;
    const read = () => {
      const style = getComputedStyle(node), size = (name: string) => parseFloat(style.getPropertyValue(name));
      const panel = size('--size-panel');
      small = screen.clientWidth < 2 * panel;
      sizes = { panel: Math.min(panel, screen.clientWidth - 2 * size('--space-edge')), row: size('--size-control') + 2 * size('--space-nest'), control: size('--size-control'), nest: size('--space-nest'), gap: size('--space-gap'), edge: size('--space-edge'), tight: size('--space-tight'), screen: screen.clientWidth, tall: screen.clientHeight };
    };
    return resized(read, screen);
  };
  $effect(() => { width = !here || apart ? corner.width : stays ? sizes.panel : corner.width + 2 * sizes.nest; });

  /** Opens under a pointer that means it, and gives it a moment to come back. The pill counts too, but not what hangs out of it. */
  const listen: Attachment<HTMLElement> = (node) => {
    const stop = new AbortController(), { signal } = stop;
    const inPill = (event: Event) => !!(event.target as Element).closest('[data-pill]');
    const later = (to: boolean, wait: number) => { clearTimeout(timer); timer = setTimeout(() => { if (here && !held) open = to || stays; }, wait); };
    const inside = ({ clientX: x, clientY: y }: PointerEvent) => { const box = node.querySelector('.glass')?.getBoundingClientRect(); return !!box && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom; };
    node.addEventListener('pointerover', (event) => { if (event.pointerType === 'touch') return; near = here && inside(event); if (open || !near) clearTimeout(timer); else later(true, waits.opens); }, { signal });
    node.addEventListener('pointerleave', (event) => { if (event.pointerType !== 'touch') { near = false; later(false, waits.leaves); } }, { signal });
    node.addEventListener('pointerdown', (event) => { held = true; touched = event.pointerType === 'touch'; }, { signal });
    for (const name of ['pointerup', 'pointercancel'] as const) window.addEventListener(name, (event) => {
      if (!held) return;
      held = false;
      if (event.pointerType !== 'touch' && !node.contains(document.elementFromPoint(event.clientX, event.clientY))) later(false, waits.leaves);
    }, { signal });
    window.addEventListener('pointerdown', (event) => { if (!node.contains(event.target as Node)) open = stays; }, { signal });
    node.addEventListener('focusin', (event) => { if (here && !inPill(event) && (event.target as Element).matches(':focus-visible')) open = true; }, { signal });
    node.addEventListener('focusout', (event) => { if (event.relatedTarget && !node.contains(event.relatedTarget as Node)) open = stays; }, { signal });
    // A finger cannot point, so the first tap on the pill opens the player and the next one does what the pill does.
    node.addEventListener('click', (event) => { if (!touched || !event.detail || !here || open || corner.saying || !inPill(event)) return; event.stopPropagation(); event.preventDefault(); open = true; }, { signal, capture: true });
    // Before whatever else closes on Escape.
    window.addEventListener('keydown', (event) => { if (event.key === 'Escape' && open && !stays) { open = false; event.stopImmediatePropagation(); } }, { signal, capture: true });
    return () => { stop.abort(); clearTimeout(timer); };
  };
</script>

<svelte:window onkeydown={key} />

<div class="player" class:small class:here {@attach room}>
  <div class="hold" bind:this={hold} class:held={afloat.held} {@attach whole} {@attach afloat.drags} {@attach listen} {@attach share('--out', () => here, 'push', { hear: (share) => { inside = !share; stir(); }, gone: () => { inside = true; if (!playing) last = undefined; } })} {@attach share('--open', () => open, 'carry', { hear: (share) => { grown = share > ROOM[low ? 'low' : 'high']; stir(); }, carries: () => (here && !apart ? pill : undefined) })} {@attach follow('--apart', () => Number(apart), 'push', '')} {@attach share('--there', () => apart || !corner.gone, 'push', { hear: (share) => { flat = share < FLAT; } })} {@attach follow('--rows', () => (here ? Number(low) : undefined), 'push', '')} {@attach follow('--pill', () => corner.width || undefined, 'push')}>
    <div class="frame" {@attach lone}>
    {#if what}
      <div class="glass" class:flat={flat || idle} inert={!here}>
        <Surface material="glass" size="panel" shape="pill" nest holds interactive={false} pointed={near} label={`Playing: ${what.title}`} expanded={open} onclick={() => { if (opened && onfull) onfull(); else open = true; }}>
          <div class="picture" data-corner data-body bind:this={picture} {@attach fade(() => (flies(flight.out) ? HELD : here), 'push')}>
            <div class="film" bind:this={film}><Swap id={what.sky ? 'sky' : what.id} what={what} by="focus">{#snippet children({ art, sky })}{#if sky}<div class="weather"><Sky weather={sky} /></div>{:else}<img data-cover {@attach unbroken} src={art} alt="" draggable="false" />{/if}{/snippet}</Swap>{#if reel && what.kind === 'film' && !what.sky}<div class="moving"><Mirror of={reel} within={here ? hold : undefined} /></div>{/if}</div>
            <div class="dark"><Shade edge="bottom" /></div>
            <!-- The picture covers the glass, so it takes the same answer to a pointer as the glass does. -->
            <div class="tint" data-tint></div>
          </div>
        </Surface>
      </div>
      <!-- On a sheet of its own, or the glass under it would show the words a second time along its rim. -->
      <Plane>
      <Themed pictured><div class="pin" inert={!pin} {@attach fade(() => pin, 'push')}><Button bare material="clear" icon={floats ? 'undo' : 'pin'} label={floats ? 'Put it back' : 'Keep it open'} pressed={floats ? undefined : pinned} whenOn={{ icon: 'unpin', label: 'Let it close' }} onclick={() => { if (floats) afloat.back(); else pinned = !pinned; }} /></div></Themed>
      <div class="foot" inert={!opened} {@attach fade(() => opened, 'push')}>
        {#if !host && !what.live}<div class="line"><Scrubber kind={what.kind} label={what.title} at={what.at} length={what.length} {onseek} bind:moving /></div>{/if}
        <div class="row">
          {#if what.wrong || !(host || book)}<Button bare material="clear" icon={what.wrong ? 'retry' : what.paused ? 'play' : 'pause'} label={what.loading ? 'Loading' : what.wrong ? 'Try again' : what.paused ? 'Play' : 'Pause'} busy={what.loading} onclick={onplay} />{/if}
          <div class="skip"><Swap fit id={song && onskip ? 'skip' : undefined} what={song ? onskip : undefined}>{#snippet children(skip)}<div class="next"><Button bare material="clear" icon="skip" label={`Next ${what?.one ?? 'song'}`} onclick={skip} /></div>{/snippet}</Swap></div>
          <div class="words" class:first={!what.wrong && (!!host || book)}><Swap id={`${what.id} ${what.wrong ?? ''}`} what={{ title: what.title, on: !!what.loading, line: moving === undefined ? (what.wrong ?? what.line ?? said(what.kind, what.at)) : said(what.kind, moving), rest: what.wrong || what.loading ? undefined : what.live?.to ?? left({ ...what, at: moving ?? what.at }) }}>{#snippet children({ title, line, rest, on })}<Shimmer {on}><Text lines={1}>{title}</Text></Shimmer><div class="under"><Text role="small" quiet counts lines={1}>{line}</Text>{#if rest}<Text role="small" quiet counts>{rest}</Text>{/if}</div>{/snippet}</Swap></div>
          <div class="aloft"><Swap fit id={flips ? 'aloft' : undefined} what={flips}>{#snippet children(flip)}<div class="own"><Button bare material="clear" icon="aloft" label="Picture in picture" pressed={aloft} disabled={!aloft && (!!what?.wrong || !!what?.loading)} onclick={flip} /></div>{/snippet}</Swap></div>
          <Button bare material="clear" icon="exit" tinted danger label="Stop" onclick={onstop} />
        </div>
      </div>
      </Plane>
    {/if}
    </div>
    {#if what}<div class="size"></div>{/if}
    <!-- Last, so everything comes out from behind it. -->
    <div class="corner" data-pill bind:this={stand}><Themed pictured={opened && !beside && !apart}>{@render children()}</Themed></div>
  </div>
</div>

<style>
  .player { position: absolute; inset: 0 0 auto; display: flex; justify-content: flex-end; padding: var(--space-edge); pointer-events: none; }
  .hold {
    /* Shares from 0 to 1: there is a pill to stand round, out of the pill, and opened out. */
    --there: 1; --apart: 0; --out: 0; --open: 0; --pill: 0px;
    /* How far it is from its place at the pill. */
    --x: 0px; --y: 0px;
    /* As high as a film or lower, and on the way from one to the other. */
    --rows: 0;
    --panel: min(var(--size-panel), var(--width-page));
    --gap: calc(var(--space-nest) * var(--out));
    /* A film is as high as its picture. What is heard or read is as high as its two rows and the line between them. */
    --high: calc((1 - var(--rows)) * var(--panel) / (var(--shape-wide)) + var(--rows) * (var(--height-rows) + var(--space-gap)));
    position: relative;
    flex: none;
    display: grid;
    justify-items: end;
  }
  .hold > * { grid-area: 1 / 1; }
  .held { cursor: grabbing; }
  /* A finger on it drags it, and scrolls nothing. */
  .frame { position: absolute; inset: 0; translate: var(--x) var(--y); touch-action: none; }
  /* It goes where the pill goes: to its right, into what takes its place. */
  .glass { position: absolute; inset: 0 0 0 calc((1 - var(--there)) * 100%); pointer-events: auto; }
  .flat { visibility: hidden; }
  .glass > :global(.coastal-surface), .glass > :global(.coastal-surface > .inside) { height: 100%; }
  /* The film is set into the glass, which runs round it as a frame. */
  .picture { position: absolute; inset: var(--space-tight); --corner: calc(var(--height-row) / 2 - var(--space-tight)); --side: var(--height-row); overflow: hidden; opacity: 0; visibility: hidden; }
  .film > :global(*) { height: 100%; }
  .moving { position: absolute; inset: 0; }
  /* As high as a still would be there. */
  .weather { position: relative; aspect-ratio: var(--shape-wide); }
  .film, .dark, .tint { position: absolute; inset: 0; }
  .film { --left: 0px; --top: 0px; --width: 100%; --height: 100%; }
  .film:global([data-flies]) { inset: var(--top) auto auto var(--left); width: var(--width); height: var(--height); }
  /* From what it is at rest, so it sets off at once and what is in it keeps up. */
  .hold {
    --from: calc(2 * var(--gap) + var(--pill));
    --low: calc(2 * var(--gap) + var(--size-control));
  }
  .size {
    width: calc(var(--from) + (var(--panel) - var(--from)) * var(--open));
    height: calc(var(--low) + (var(--high) - var(--low)) * var(--open));
  }
  /* It stands as far from every side as anything nested does, and its corner follows from that. */
  /* Closing it may go a little too far, as far as the space round the pill. */
  .corner { --round: calc(var(--gap) * (1 - var(--apart))); --outer-corner: calc(var(--height-row) / 2 - var(--round)); padding: var(--round); padding-inline-start: max(0px, var(--round) + (var(--panel) - var(--from)) * min(0, var(--open))); }
  .pin, .foot { position: absolute; opacity: 0; visibility: hidden; }
  .pin { top: var(--space-nest); left: var(--space-nest); }
  .foot { inset: auto var(--space-nest) var(--space-nest); }
  .line { padding-inline: var(--space-nest); margin-block-end: var(--space-nest); }
  .row { display: flex; align-items: center; gap: var(--space-nest); }
  .words { flex: 1; min-width: 0; }
  /* Without a button before them they begin where the line over them does. */
  .words.first { padding-inline-start: var(--space-nest); }
  /* What is said about it, and what is left of it at the end, as in the bar. */
  .under { display: flex; justify-content: space-between; gap: var(--space-nest); }
  .under > :global(:last-child:not(:first-child)) { flex: none; }
  /* It takes its gap along when it goes. */
  .skip { flex: none; margin-inline-start: calc(-1 * var(--space-nest)); }
  .next { display: flex; padding-inline-start: var(--space-nest); }
  .aloft { flex: none; margin-inline-end: calc(-1 * var(--space-nest)); }
  .own { display: flex; padding-inline-end: var(--space-nest); }
</style>
