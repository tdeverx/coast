<!--
  What is playing, on the whole screen. The picture comes out of the small player and goes back into it, and plays on all the while.
  Everything you can do stands in the pill of a `Chat`, which gets the same `hands`. Over a film that leaves after a while.
  Near its end `next` can take the screen, as a `Hero`: what plays goes on in the small player.
  A song has nothing to hide, so there it stays, with the cover, or the `record` it is on, over a blur and a dark that come up out of the edge, as the side has.
  Everything on the screen is dark for as long as it is `open`, on a light page too.
-->
<script lang="ts">
  import { unbroken } from '../materials/unbroken';
  import { onMount, tick, untrack, type ComponentProps, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Button from '../elements/Button.svelte';
  import { hops, type Playing } from '../elements/playing';
  import Words from '../elements/Words.svelte';
  import type { Wording } from '../elements/words';
  import { useMotion } from '../materials/linked.svelte';
  import Plane from '../materials/Plane.svelte';
  import { resized } from '../materials/resized';
  import Mirror from '../elements/Mirror.svelte';
  import Verse from '../elements/Verse.svelte';
  import Vinyl from '../elements/Vinyl.svelte';
  import type { Line } from '../elements/verse';
  import Swap from '../materials/Swap.svelte';
  import Blurred from '../materials/Blurred.svelte';
  import { scheme } from '../tokens/root';
  import { screen as screenOf } from '../tokens/screen';
  import { lasts } from '../tokens/hands';
  import Edge from './Edge.svelte';
  import Hero from './Hero.svelte';
  import type { Featured } from './featured';
  import { useFlight, type Spot } from './flight.svelte';
  import type { Hands } from './hands.svelte';
  import { handKeys, pressed, type Keys } from './keyboard';
  import { useAnyMenu } from './menus.svelte';

  let { playing, open, onclose, ongone, onplay, onseek, host, words, lines, record, look, volume = $bindable(), muted = $bindable(false), covered = false, beside = false, quiet = false, under = 0, fresh = false, hands, reel, next, onnext, ways, onstay, onaloft, controls = $bindable(false), stands = $bindable(0) }: {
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
    /** For a song: all of its words and when each line comes. They stand beside the record and go along by themselves, and a press on one goes there. Without them the record has the middle. */
    lines?: Line[];
    /** The record a song is on, in place of its cover: it turns while it plays, and a press on a ring plays that song. */
    record?: Pick<ComponentProps<typeof Vinyl>, 'name' | 'art' | 'tracks' | 'on' | 'onpick'>;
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
    /** A side stands over its right for something that is seen on it, like how its subtitles look. They stand in the middle of what that leaves. */
    beside?: boolean;
    /** Someone is busy with something else over it, like writing to friends. The controls stay away whatever the pointer does, and come back when it is asked for again. Its keys still work. */
    quiet?: boolean;
    /** It was just started, or is being stopped: it comes up over the page, and goes down again. Without it, it grows out of the small player and goes back into it. */
    fresh?: boolean;
    /** The film itself, from a `Reel`. It then moves here, over its still, and says what shape it has. The still fills the screen until then, whatever the shape of either. */
    reel?: HTMLVideoElement;
    /** What comes after it, once it is time for that. It takes the screen, and what plays goes on in the small player. Its `note` says when it starts. Keep it until the next one plays. */
    next?: Featured;
    /** On to the next one now, with Play now. Leave it out when that is nothing that can play. */
    onnext?: () => void;
    /** What stands beside Play now: `Button`s, like one to rate what was watched. */
    ways?: Snippet;
    /** Someone wants what plays back on the whole screen: Escape. Leave out `next` from then on, and do that too when the picture in the small player is pressed. */
    onstay?: () => void;
    /** Into a window of its own and back, for its key, see `Aloft`. */
    onaloft?: () => void;
    /** Whether the controls are there, for what comes and goes along with them, like the pill. */
    controls?: boolean;
    /** How high the controls are, in px, or 0 while they are away. Out by itself, for the way past an intro, the pill counts too. For what stands above them, like a `Caption`. */
    stands?: number;
  } = $props();
  const { fade, focus, follow, share, slide, swipe } = useMotion(), flight = useFlight(), menu = useAnyMenu();
  const song = $derived(playing.kind === 'song');
  // What has the whole screen is dark round it, by day too.
  $effect.pre(() => { if (open) return scheme.film(); });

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
    // Only who came to it with the keyboard goes back to it. After a click Space is for what plays, not for that button again.
    const at = document.activeElement as HTMLElement | null;
    before = at?.matches(':focus-visible') ? at : undefined;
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
  let wide = $state(0), high = $state(0), ratio = $state(untrack(() => (reel?.videoWidth ? reel.videoWidth / reel.videoHeight : 16 / 9)));
  const screen: Attachment<HTMLElement> = (node) => resized(() => { wide = node.offsetWidth; high = node.offsetHeight; }, node);
  /** As large as it can be with all of it in sight. */
  const fits: Attachment<HTMLElement> = (node) => {
    node.style.setProperty('--fit-wide', `${Math.min(wide, high * ratio).toFixed(2)}px`);
    node.style.setProperty('--fit-high', `${Math.min(high, wide / ratio).toFixed(2)}px`);
  };

  /** The picture of the film is there. One that plays in the small player already has it. */
  let seen = $state(untrack(() => !!reel?.videoWidth && reel.readyState >= 2));
  /** Until it is, its still has the whole screen. What is on its way out stays as it was. */
  let waits = $state(untrack(() => playing.kind !== 'song' && !(reel && seen)));
  $effect.pre(() => { if (open) waits = !song && !(reel && seen); });
  /** It has all of the screen, so the still can lie under the film and give way to it and to the bars beside it. */
  let filled = $state(false);
  const lies = $derived(!song && (still || filled) && pulled === 0), large = $derived(playing.wide ?? playing.art);

  /** Filled, or all of it with bars beside it. */
  let whole = $state(false);
  let full = $state(false);
  const can = typeof document !== 'undefined' && document.fullscreenEnabled;
  const flip = () => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});

  const go = (by: number) => onseek(Math.min(playing.length, Math.max(0, playing.at + by)));
  const back = () => { if (aside) onstay?.(); else if (hands.page) hands.page = undefined; else onclose(); };
  const free: Keys = $derived({
    Escape: back, m: () => { if (volume !== undefined) muted = !muted; }, z: () => { whole = !whole; }, f: () => { if (can) flip(); }, p: onaloft,
  });
  const led: Keys = { ' ': () => onplay(), k: () => onplay(), ArrowLeft: () => go(-hops.back), ArrowRight: () => go(hops.on) };
  /** What is on like television can only be held. */
  const holds: Keys = { ' ': () => onplay(), k: () => onplay() };
  function key(event: KeyboardEvent) {
    if (!open || covered || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || menu()) return;
    if ((event.target as Element).closest('input, textarea, [contenteditable]')) return;
    wake();
    pressed(event, host ? free : { ...free, ...(playing.live ? holds : led) });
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

{#snippet cover(what: string)}<Swap id={playing.id} {what} by="fade">{#snippet children(art)}<img data-cover {@attach unbroken} src={art} alt="" draggable="false" />{/snippet}</Swap>{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_tabindex (it takes the keyboard when it opens, for its keys) -->
<section aria-label={`Playing: ${playing.title}`} tabindex="-1" class:away={!there && !aside && !(quiet && awake)} bind:this={element} {@attach screen}
  onfocusin={({ target }) => { keys = target !== element && (target as Element).matches(':focus-visible'); }} onfocusout={() => { keys = false; }}>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (the keys for the same are on the window) -->
  <div class="hand" onclick={tap} ondblclick={() => { whole = !whole; }} {@attach swipe((far) => { pulled = far; }, onclose, 'down')}></div>
  <!-- On a sheet of its own, or its blur would show the words of the page that lies under all of this. -->
  {#if lead}<div class="next" inert={!aside} {@attach fade(() => open, 'push', { gone: () => { lead = undefined; gone(); } })}><Plane past><div class="under"></div><div class="lead"><Hero full titles={[lead]} covered={covered || !aside}>{#snippet actions()}{#if onnext}<Button material="clear" icon="play" label="Play now" onclick={onnext} />{/if}{@render ways?.()}{/snippet}</Hero></div></Plane></div>{/if}
  <Plane past>
    <div class="screen" {@attach slide(() => !still || up, 'push')}>
      <div class="behind" {@attach fade(() => (still || up) && 1 - pulled, 'push')}></div>
      <!-- Its shares stand on the picture itself. On the section, which only holds glass, the glass would take them for its own move and be a picture behind. -->
      {#if !song}<div class="first" class:lies {@attach fade(() => waits, 'push')}>{@render cover(large)}</div>{/if}
      <div class="picture" class:still class:landed class:waits class:bare={lies && !waits} data-corner {@attach start} {@attach fits} {@attach share('--crop', () => whole || song, 'push')} {@attach share('--full', () => up, 'push', { gone, hear: (share) => { flight.out = Math.max(0, share); filled = up && share >= 1; if (up && share >= 1) lead = undefined; } })} {@attach share('--pulled', () => pulled, 'push')} {@attach (node) => { flight.large = () => node.getBoundingClientRect(); }} {@attach fade(() => still || up || !!from, 'push')}>
        <div class="own">{@render cover(song ? playing.art : large)}</div>
        {#if song && record}<div class="ground" {@attach fade(() => up, 'push')}><Swap id={playing.id} what={playing.art} by="fade">{#snippet children(art)}<Blurred {art} hides />{/snippet}</Swap><span class="shade"></span></div>{/if}
        {#if reel && !song}<div class="moving" {@attach fade(() => !waits, 'push')}><Mirror of={reel} within={filled && open && !aside && !waits ? element : undefined} bind:seen onshape={(shape) => { ratio = shape; }} /></div>{/if}
      </div>
    </div>
  </Plane>

  <Edge at="bottom" by="focus" shade shown={there && song} stands={high} />
  <Plane>
    {#each [false, true] as top (top)}
      <div class="said" class:top {@attach share('--beside', () => beside, 'push')} {@attach follow('--rise', () => rise, 'refocus')} {@attach focus(() => up && pulled === 0 && !song && !under && top === hands.talks)}>{#if words}<Words {...look}>{words}</Words>{/if}</div>
    {/each}
    <div class="all" class:small={screenOf.phone} inert={!there} {@attach focus(() => there)}>
      <div class="corner"><Button bare material="clear" icon="down" label="Back to the page" onclick={onclose} /></div>
      {#if song && record}
        <div class="record" {@attach share('--sung', () => sings, 'push')}>
          <div class="turns"><Vinyl {...record} at={playing.at} turns={open && !playing.paused && !playing.loading} /></div>
          {#if sung}<div class="sung" {@attach fade(() => sings, 'refocus', { gone: () => { sung = undefined; } })}><Swap id={sung.id} what={sung}>{#snippet children(sung, here)}<Verse label={sung.title} lines={sung.lines} at={here ? playing.at : 0} onseek={host ? undefined : onseek} />{/snippet}</Swap></div>{/if}
        </div>
      {:else if song}<div class="cover"><Swap id={playing.id} what={playing.art}>{#snippet children(art)}<div class="square" data-corner><img data-cover {@attach unbroken} src={art} alt="" draggable="false" /></div>{/snippet}</Swap></div>{/if}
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
  .screen {
    position: absolute;
    inset: var(--space-section);
    /* by hand: from where nothing of it shows yet, not the ground that goes on past it either */
    translate: 0 calc(100% * 1.2);
    visibility: hidden;
  }
  .behind { position: absolute; inset: calc(-1 * (var(--space-section) + var(--reach-blur))); background: var(--canvas); opacity: 0; visibility: hidden; }
  .picture {
    /* From the small player to the whole screen, and how far a finger has pulled it down. */
    --full: 0; --pulled: 0;
    /* All of it in sight, or filled. */
    --crop: 0; --waits: 0; --fit-wide: 100%; --fit-high: 100%;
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
    --wide: calc(var(--fit-wide) + (100% - var(--fit-wide)) * max(var(--crop), var(--waits)));
    --high: calc(var(--fit-high) + (100% - var(--fit-high)) * max(var(--crop), var(--waits)));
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
  .picture.waits { --waits: 1; }
  .bare > .own { opacity: 0; }
  /* The same still in the same place, which stays there while the film comes in over it. */
  .first { position: absolute; inset: 0; opacity: 0; visibility: hidden; }
  .first:not(.lies) { display: none; }
  .picture > :global(*) { height: 100%; }
  .moving { position: absolute; inset: 0; opacity: 0; visibility: hidden; }
  .ground { position: absolute; inset: 0; opacity: 0; visibility: hidden; }
  .shade { position: absolute; inset: 0; background: var(--fill-shade); }
  .all { position: absolute; inset: 0; display: grid; grid-template: minmax(0, 1fr) auto / minmax(0, 1fr); opacity: 0; visibility: hidden; }
  .corner { position: absolute; top: calc(var(--space-edge) + var(--outer-head, 0px)); left: var(--space-edge); }
  /* A record with its words beside it, or under it on a phone. It glides to the middle when there are none. by hand: how much of the room the words have */
  .record { --sung: 0; position: relative; margin: var(--space-section) var(--space-edge) var(--space-edge); }
  .turns, .sung { position: absolute; inset: 0; }
  .turns { right: calc(100% * 0.52 * var(--sung)); } /* by hand: as said above */
  .sung { left: calc(100% * 0.52); padding-right: var(--space-section); opacity: 0; visibility: hidden; } /* by hand: as said above */
  .small > .record { margin-block: calc(var(--space-edge) + var(--size-control) + var(--outer-head, 0px)) 0; }
  .small > .record > .turns { right: 0; bottom: calc(100% * 0.46 * var(--sung)); } /* by hand: as said above */
  .small > .record > .sung { left: 0; top: calc(100% * 0.56); padding-inline: var(--space-edge); } /* by hand: as said above */
  .pill { --clear: 0px; grid-row: 2; height: var(--clear); }
  /* How high the controls stand that it makes way for. */
  .said { --rise: 0px; --beside: 0; position: absolute; inset: auto calc(var(--space-edge) + var(--beside) * var(--width-side)) calc(max(var(--rise), var(--space-edge)) + var(--space-gap) + var(--outer-foot, 0px)) var(--space-edge); text-align: center; pointer-events: none; opacity: 0; visibility: hidden; }
  /* Under the corners, while friends talk where it stood. */
  .said.top { inset-block: calc(var(--space-edge) + var(--outer-head, 0px) + var(--size-control) + var(--space-gap)) auto; }
  /* In the middle of what the controls leave free, as large as a panel or as fits. */
  .cover { container-type: size; margin: var(--reach-blur) var(--space-edge) var(--space-section); }
  .cover :global(.slot) { display: grid; place-content: center; }
  .square { --corner: var(--radius); --side: var(--size-panel); width: min(var(--size-panel), 100cqw, 100cqh); aspect-ratio: var(--shape-square); overflow: hidden; }
</style>
