<!--
  What is playing, on the whole screen. The picture comes out of the small player and goes back into it, and plays on all the while.
  Everything you can do stands in the pill of a `Chat`, which gets the same `hands`. Over a film that leaves after a while.
  Near its end `next` can take the screen, as a `Hero`: what plays goes on in the small player.
  A song has nothing to hide, so there it stays, with the cover over a blur and a dark that come up out of the edge, as the side has.
-->
<script lang="ts">
  import { unbroken } from '../materials/unbroken';
  import { onMount, tick, untrack, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Button from '../elements/Button.svelte';
  import Cover from '../elements/Cover.svelte';
  import { hops, type Playing } from '../elements/playing';
  import Verse from '../elements/Verse.svelte';
  import Vinyl from '../elements/Vinyl.svelte';
  import type { Line } from '../elements/verse';
  import Words from '../elements/Words.svelte';
  import type { Wording } from '../elements/words';
  import { useMotion } from '../materials/linked.svelte';
  import Blurred from '../materials/Blurred.svelte';
  import Plane from '../materials/Plane.svelte';
  import { resized } from '../materials/resized';
  import Mirror from '../elements/Mirror.svelte';
  import Swap from '../materials/Swap.svelte';
  import { lasts } from '../tokens/hands';
  import { screen as screenOf } from '../tokens/screen';
  import Edge from './Edge.svelte';
  import Hero from './Hero.svelte';
  import type { Featured } from './featured';
  import { useFlight, type Spot } from './flight.svelte';
  import type { Hands } from './hands.svelte';
  import { handKeys } from './keyboard';
  import { useAnyMenu } from './menus.svelte';

  let { playing, open, onclose, ongone, onplay, onseek, host, words, lines, record, corner, look, volume = $bindable(), muted = $bindable(false), covered = false, quiet = false, under = 0, fresh = false, hands, reel, next, onnext, onstay, controls = $bindable(false), stands = $bindable(0) }: {
    /** What is playing. */
    playing: Playing;
    /** Whether it has the whole screen. While it goes back into the small player it is still drawn, until `ongone`. */
    open: boolean;
    /** Someone wants back to the page: the button, Escape, or a finger that pulls the picture down. It plays on. */
    onclose: () => void;
    /** The picture is back in the small player. The moment to take it off the stage. */
    ongone?: () => void;
    /** Plays or pauses. */
    onplay: () => void;
    onstop: () => void;
    /** Go there, in seconds. */
    onseek: (seconds: number) => void;
    /** Back to the song before. */
    onback?: () => void;
    /** On to the next song. */
    onskip?: () => void;
    /** Who has the controls, when that is someone else, like in a party. Then it can be looked at and not be touched. */
    host?: string;
    /** What is being said right now, for subtitles that are not in the picture. */
    words?: string;
    /** For what is only heard: all of its words and when each comes, beside its cover. They go along by themselves, and a press on one goes there. A concept. */
    lines?: Line[];
    /** The record a song is on, in place of its cover: it turns while it plays, and a press on a ring plays that song. Its words stand beside it, and a song without any leaves the record in the middle. A concept. */
    record?: { name: string; art: string; tracks: { name: string; length: number }[]; on: number; onpick: (track: number) => void };
    /** Beside the way back: `Button`s of clear glass, like to read on from here. A concept. */
    corner?: Snippet;
    /** What those look like, as someone set it. See `Words`. */
    look?: Partial<Wording>;
    /** From 0 to 100, for `M`, which mutes. Without it there is no volume, like on a phone, which has its own buttons for that. */
    volume?: number;
    muted?: boolean;
    /** Its controls stand in the pill of a `Chat`. Hand the same ones to that, in its `player`. */
    hands: Hands;
    /** How high what is said above the controls is, in px, like a `Caption`. The blur reaches under it, and the subtitles make way. */
    under?: number;
    /** Something else has the screen for a moment, like the side. It plays on, and its controls and keys wait. */
    covered?: boolean;
    /** Someone is busy with something else over it, like writing to friends. The controls stay away whatever the pointer does, and come back when it is asked for again. Its keys still work. */
    quiet?: boolean;
    /** It was just started, or is being stopped: it comes into focus where it stands, and goes out of it there. Without it, it grows out of the small player and goes back into it. */
    fresh?: boolean;
    /** The film itself, from a `Reel`. It then moves here, over its still, and says what shape it has. */
    reel?: HTMLVideoElement;
    /** What comes after it, once it is time for that. It takes the screen, and what plays goes on in the small player. Its `note` says when it starts. Keep it until the next one plays. */
    next?: Featured;
    /** On to the next one now. */
    onnext?: () => void;
    /** Someone wants what plays back on the whole screen: Escape. Leave out `next` from then on, and do that too when the picture in the small player is pressed. */
    onstay?: () => void;
    /** Whether the controls are there, for what comes and goes along with them, like the pill. */
    controls?: boolean;
    /** How high the controls are, in px, or 0 while they are away. Out by itself, for the way past an intro, the pill counts too. For what stands above them, like a `Caption`. */
    stands?: number;
  } = $props();
  const { fade, focus, follow, share, swipe } = useMotion(), flight = useFlight(), menu = useAnyMenu();
  const song = $derived(playing.kind === 'song');
  /** The words that stand beside a record. They stay while they leave. */
  let sung = $state.raw<{ id: string; title: string; lines: Line[] }>();
  const sings = $derived(!!record && song && !!lines?.length);
  $effect.pre(() => { if (sings) sung = { id: playing.id, title: playing.title, lines: lines! }; });

  /** What comes next has the screen, and what plays goes on in the small player. */
  const aside = $derived(open && !!next && !song);
  /** That is still under the picture while it grows back. */
  let lead = $state.raw<Featured>(), away = false;
  $effect.pre(() => { if (aside) lead = next; });

  // It is made where the small one is, and only then grows.
  let up = $state(false), landed = $state(false), still = $state(untrack(() => fresh)), from = $state.raw<Spot>(), pulled = $state(0), element = $state<HTMLElement>(), before: HTMLElement | undefined;
  onMount(() => {
    before = (document.activeElement as HTMLElement | null) ?? undefined;
    return () => { flight.open = false; flight.out = 0; flight.large = undefined; };
  });
  $effect(() => {
    const wanted = open && !aside, beside = aside;
    untrack(() => {
      still = fresh && !beside && !away;
      away = beside;
      if (still) from = undefined;
      else if (wanted) from = flight.place?.(false) ?? from; else from = flight.place?.(true) ?? from;
      if (wanted) { landed = false; flight.open = true; handKeys(() => element, () => open); wake(); void tick().then(() => { up = open; }); }
      else flight.open = up = false;
    });
  });
  const gone = () => { landed = aside; if (!open && !lead && element) { ongone?.(); handKeys(() => before); } };
  const start: Attachment<HTMLElement> = (node) => {
    for (const side of ['left', 'top', 'width', 'height'] as const) {
      if (from) node.style.setProperty(`--${side}`, `${from[side].toFixed(2)}px`);
      else node.style.removeProperty(`--${side}`);
    }
  };

  // The controls.
  let awake = $state(true), keys = $state(false), timer: ReturnType<typeof setTimeout> | undefined;
  const stays = $derived(song || !!playing.paused || menu() || !!hands.page || hands.keys || hands.moving !== undefined || hands.pointing !== undefined || hands.holds || keys);
  const there = $derived(up && !covered && !quiet && pulled === 0 && (awake || stays));
  const foot = $derived(hands.high);
  /** How high the pill is, also when it is only out for the way past an intro. */
  const rise = $derived(there || (up && !covered && pulled === 0 && hands.offers) ? foot : 0);
  $effect(() => { controls = there; stands = rise; });
  $effect(() => { const to = hands; Object.assign(to, { there, full: can ? full : undefined, flip, wake, home: element }); return () => { to.there = false; }; });
  function wake() { awake = true; clearTimeout(timer); timer = setTimeout(() => { awake = false; }, lasts.glance * 1000); }
  $effect(() => { if (!stays) untrack(wake); });
  // What brought it back to the film was a hand on something else, so the controls wait for the next one.
  $effect(() => { if (quiet) return () => { clearTimeout(timer); awake = false; }; });
  $effect(() => () => clearTimeout(timer));

  // by hand: until the film says what it is
  let wide = $state(0), high = $state(0), ratio = $state(16 / 9);
  const screen: Attachment<HTMLElement> = (node) => resized(() => { wide = node.offsetWidth; high = node.offsetHeight; }, node);
  /** As large as it can be with all of it in sight. */
  const fits: Attachment<HTMLElement> = (node) => {
    node.style.setProperty('--fit-wide', `${Math.min(wide, high * ratio).toFixed(2)}px`);
    node.style.setProperty('--fit-high', `${Math.min(high, wide / ratio).toFixed(2)}px`);
  };

  /** Filled, or all of it with bars beside it. */
  let whole = $state(false);
  let full = $state(false);
  const can = typeof document !== 'undefined' && document.fullscreenEnabled;
  const flip = () => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});

  const go = (by: number) => onseek(Math.min(playing.length, Math.max(0, playing.at + by)));
  const back = () => { if (aside) onstay?.(); else if (hands.page) hands.page = undefined; else onclose(); };
  const free: Record<string, () => void> = {
    Escape: back, m: () => { if (volume !== undefined) muted = !muted; }, z: () => { whole = !whole; }, f: () => { if (can) flip(); },
  };
  const led: Record<string, () => void> = { ' ': () => onplay(), k: () => onplay(), ArrowLeft: () => go(-hops.back), ArrowRight: () => go(hops.on) };
  function key(event: KeyboardEvent) {
    if (!open || covered || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || menu()) return;
    const on = event.target as Element;
    if (on.closest('input, textarea, [contenteditable]')) return;
    wake();
    const name = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    // What has the keyboard comes first: a button is pressed, a line is moved, a row scrolls.
    if (name === ' ' && on.closest('button, a')) return;
    if (name.startsWith('Arrow') && on.closest('[role=slider], [data-more]')) return;
    const act = free[name] ?? (host ? undefined : led[name]);
    if (act) { event.preventDefault(); act(); }
  }
  /** A finger on the picture brings the controls, or sends them away. */
  let last = '', busy = false;
  function tap() {
    // That press was for closing what was over it.
    if (busy) return;
    if (hands.page) hands.page = undefined;
    else if (last === 'touch' && there && !stays) { clearTimeout(timer); awake = false; }
    else wake();
  }
</script>

<svelte:window onkeydown={key} onpointermove={(event) => { if (event.pointerType !== 'touch' && open) { keys = false; hands.keys = false; wake(); } }} onpointerdowncapture={(event) => { last = event.pointerType; busy = quiet; if (there) wake(); }} />
<svelte:document onfullscreenchange={() => { full = !!document.fullscreenElement; }} />

<!-- svelte-ignore a11y_no_noninteractive_tabindex (it takes the keyboard when it opens, for its keys) -->
<section aria-label={`Playing: ${playing.title}`} tabindex="-1" class:away={!there && !aside && !(quiet && awake)} bind:this={element} {@attach screen}
  onfocusin={({ target }) => { keys = target !== element && (target as Element).matches(':focus-visible'); }} onfocusout={() => { keys = false; }}>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (the keys for the same are on the window) -->
  <div class="hand" onclick={tap} ondblclick={() => { whole = !whole; }} {@attach swipe((far) => { pulled = far; }, onclose, 'down')}></div>
  <!-- On a sheet of its own, or its blur would show the words of the page that lies under all of this. -->
  {#if lead}<div class="next" inert={!aside} {@attach fade(() => open, 'push', { gone: () => { lead = undefined; gone(); } })}><Plane past><div class="under"></div><div class="lead"><Hero full titles={[lead]} covered={covered || !aside}>{#snippet actions()}<Button material="clear" icon="play" label="Play now" onclick={onnext} />{/snippet}</Hero></div></Plane></div>{/if}
  <Plane past>
    <div class="screen" {@attach focus(() => !still || up)}>
      <div class="behind" {@attach fade(() => up && 1 - pulled, 'push')}></div>
      <!-- Its shares stand on the picture itself. On the section, which only holds glass, the glass would take them for its own move and be a picture behind. -->
      <div class="picture" class:still class:landed data-corner {@attach start} {@attach fits} {@attach share('--crop', () => whole || song, 'push')} {@attach share('--full', () => up, 'push', { gone, hear: (share) => { flight.out = Math.max(0, share); if (up && share >= 1) lead = undefined; } })} {@attach share('--pulled', () => pulled, 'push')} {@attach (node) => { flight.large = () => node.getBoundingClientRect(); }} {@attach fade(() => up || !!from, 'push')}>
        <Swap id={playing.id} what={playing.art} by="fade">{#snippet children(art)}<img {@attach unbroken} src={art} alt="" draggable="false" onload={({ currentTarget }) => { const { naturalWidth, naturalHeight } = currentTarget as HTMLImageElement; if (naturalHeight && !song && !reel) ratio = naturalWidth / naturalHeight; }} />{/snippet}</Swap>
        {#if song && (record || lines?.length)}<div class="ground" {@attach fade(() => up, 'push')}><Swap id={playing.id} what={playing.art} by="fade">{#snippet children(art)}<Blurred {art} hides />{/snippet}</Swap><span class="shade"></span></div>{/if}
        {#if reel && !song}<div class="moving"><Mirror of={reel} onshape={(shape) => { ratio = shape; }} /></div>{/if}
      </div>
    </div>
  </Plane>

  <Edge at="bottom" by="focus" shade shown={there && song} stands={high} />
  <Plane>
    {#each [false, true] as top (top)}
      <div class="said" class:top {@attach follow('--rise', () => rise, 'refocus')} {@attach focus(() => up && pulled === 0 && !song && !under && top === hands.talks)}>{#if words}<Words {...look}>{words}</Words>{/if}</div>
    {/each}
    <div class="all" class:lined={song && !record && !!lines?.length} class:small={screenOf.phone} inert={!there} {@attach focus(() => there)}>
      <div class="corner"><Button bare material="clear" icon="down" label="Back to the page" onclick={onclose} />{@render corner?.()}</div>
      {#if song && record}
        <div class="record" {@attach share('--sung', () => sings, 'push')}>
          <div class="turns"><Vinyl alone {...record} at={playing.at} turns={open && !playing.paused && !playing.loading} /></div>
          {#if sung}<div class="sung" {@attach fade(() => sings, 'refocus', { gone: () => { sung = undefined; } })}><Swap id={sung.id} what={sung}>{#snippet children(sung, here)}<Verse label={sung.title} lines={sung.lines} at={here ? playing.at : 0} {onseek} />{/snippet}</Swap></div>{/if}
        </div>
      {:else if song}<div class="cover"><Swap id={playing.id} what={playing.art}>{#snippet children(art)}{#if playing.as}<div class="thing" class:disc={playing.as === 'record'}><Cover {art} as={playing.as} /></div>{:else}<div class="square" data-corner><img {@attach unbroken} src={art} alt="" draggable="false" /></div>{/if}{/snippet}</Swap></div>{/if}
      {#if song && !record && lines?.length}<div class="verse"><Verse label={playing.title} {lines} at={playing.at} size={playing.as === 'book' ? 'title' : 'long'} {onseek} /></div>{/if}
      <div class="pill" {@attach follow('--clear', () => foot, 'push')}></div>
    </div>
  </Plane>
</section>

<style>
  section {
    position: absolute;
    inset: 0;
    outline: none;
    pointer-events: auto;
  }
  .away { cursor: none; }
  /* The sheet goes on past the screen. What is on it keeps to the screen. */
  .hand { position: absolute; inset: 0; touch-action: none; }
  .screen { position: absolute; inset: var(--space-section); }
  .behind { position: absolute; inset: calc(-1 * (var(--space-section) + var(--reach-blur))); background: var(--canvas); opacity: 0; visibility: hidden; }
  .picture {
    /* From the small player to the whole screen, and how far a finger has pulled it down. */
    --full: 0; --pulled: 0;
    /* All of it in sight, or filled. */
    --crop: 0; --fit-wide: 100%; --fit-high: 100%;
    --left: 0px; --top: 0px; --width: 100%; --height: 100%;
    /* Where it is on that way. What comes into focus where it stands is there already. */
    --at: var(--full);
    --small: calc(1 - var(--at));
    /* Pulled down it goes along with the finger and gets smaller, down to half. */
    --less: calc(1 - var(--pulled) / 2);
    /* by hand: round after the first eighth of the way */
    --corner: calc(max(0, var(--small), min(1, var(--pulled) * 8)) * (var(--height-row) / 2 - var(--space-tight)));
    --side: var(--height-row);
    position: absolute;
    /* Where it goes: in the middle, as large as it fits, or over all of the screen. */
    --wide: calc(var(--fit-wide) + (100% - var(--fit-wide)) * var(--crop));
    --high: calc(var(--fit-high) + (100% - var(--fit-high)) * var(--crop));
    /* by hand: it follows the finger down and stays near the middle */
    left: calc(var(--left) * var(--small) + ((100% - var(--wide)) / 2 + var(--wide) * var(--pulled) / 4) * var(--at));
    top: calc(var(--top) * var(--small) + ((100% - var(--high)) / 2 + 100% * var(--pulled)) * var(--at));
    width: calc((var(--width) * var(--small) + var(--wide) * var(--at)) * var(--less));
    height: calc((var(--height) * var(--small) + var(--high) * var(--at)) * var(--less));
    overflow: hidden;
    opacity: 0;
    visibility: hidden;
  }
  .next { position: absolute; inset: 0; opacity: 0; visibility: hidden; }
  /* Past the screen there is nothing of the hero, and its blur would find the page there. */
  .under { position: absolute; inset: 0; background: var(--canvas); }
  .lead { position: absolute; inset: var(--space-section); pointer-events: auto; }
  /* The small player has it now. */
  .landed { clip-path: circle(0); }
  .picture.still { --at: 1; }
  img { display: block; width: 100%; height: 100%; object-fit: cover; }
  .picture > :global(*) { height: 100%; }
  .moving { position: absolute; inset: 0; }
  .ground { position: absolute; inset: 0; opacity: 0; visibility: hidden; }
  .shade { position: absolute; inset: 0; background: var(--fill-shade); }
  .all { position: absolute; inset: 0; display: grid; grid-template: minmax(0, 1fr) auto / minmax(0, 1fr); opacity: 0; visibility: hidden; }
  .corner { display: flex; gap: var(--space-gap); position: absolute; top: var(--space-edge); left: var(--space-edge); }
  .pill { --clear: 0px; grid-row: 2; height: var(--clear); }
  /* How high the controls stand that it makes way for. */
  .said { --rise: 0px; position: absolute; inset: auto var(--space-edge) calc(max(var(--rise), var(--space-edge)) + var(--space-gap)); text-align: center; pointer-events: none; opacity: 0; visibility: hidden; }
  /* Under the corners, while friends talk where it stood. */
  .said.top { inset-block: calc(var(--space-edge) + var(--size-control) + var(--space-gap)) auto; }
  /* In the middle of what the controls leave free, as large as a panel or as fits. */
  .cover { container-type: size; margin: var(--reach-blur) var(--space-edge) var(--space-section); }
  .cover :global(.slot) { display: grid; place-content: center; }
  /* The cover makes room for the words, beside it or over them. by hand: how much each has, and as high as a cover may be on a phone */
  .lined:not(.small) { grid-template-columns: repeat(5, minmax(0, 1fr)); }
  .lined:not(.small) > .cover { grid-column: span 2; }
  .lined:not(.small) > .verse { grid-column: span 3; }
  .lined > .pill { grid-column: 1 / -1; }
  .verse { min-height: 0; margin: var(--reach-blur) calc(2 * var(--space-section)) var(--space-edge) 0; } /* by hand: as said above */
  .lined.small { grid-template: calc(var(--size-panel) * 0.55) minmax(0, 1fr) auto / minmax(0, 1fr); } /* by hand: as said above */
  .small > .cover { margin-block: calc(var(--space-edge) + var(--size-control)) 0; }
  .small > .verse { margin: var(--space-gap) var(--space-edge); }
  .lined.small > .pill { grid-row: 3; }
  /* A record with its words beside it, or under it on a phone. It glides to the middle when a song has none. by hand: how much of the room the words have */
  .record { --sung: 0; position: relative; margin: var(--space-section) var(--space-edge) var(--space-edge); }
  .turns, .sung { container-type: size; position: absolute; inset: 0; }
  .turns { right: calc(100% * 0.52 * var(--sung)); } /* by hand: as said above */
  .sung { left: calc(100% * 0.52); padding-right: var(--space-section); } /* by hand: as said above */
  .small > .record { margin-block: calc(var(--space-edge) + var(--size-control)) 0; }
  .small > .record > .turns { right: 0; bottom: calc(100% * 0.46 * var(--sung)); } /* by hand: as said above */
  .small > .record > .sung { left: 0; top: calc(100% * 0.56); padding-inline: var(--space-edge); } /* by hand: as said above */
  .thing { height: min(var(--size-panel) * 1.25, 100cqh, 100cqw * 1.3); } /* by hand: as said below */
  .disc { height: min(var(--size-panel), 100cqh, 100cqw * 0.72); margin-inline-end: calc(0.3 * min(var(--size-panel), 100cqh, 100cqw * 0.72)); } /* by hand: a book is higher than a square, and what comes out of a sleeve needs room */
  .square { --corner: var(--radius); --side: var(--size-panel); width: min(var(--size-panel), 100cqw, 100cqh); aspect-ratio: var(--shape-square); overflow: hidden; }
</style>
