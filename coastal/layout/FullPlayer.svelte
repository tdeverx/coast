<!--
  What is playing, on the whole screen. The picture comes out of the small player and goes back into it, and plays on all the while.
  Everything you can do stands in the pill of a `Chat`, which gets the same `hands`. Over a film that leaves after a while.
  Near its end `next` can take the screen, as a `Hero`: what plays becomes a `Card` in the corner and plays on there.
  A song has nothing to hide, so there it stays, with the cover over a blur and a dark that come up out of the edge, as the side has.
-->
<script lang="ts">
  import { unbroken } from '../materials/unbroken';
  import { onMount, tick, untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Button from '../elements/Button.svelte';
  import Card from '../elements/Card.svelte';
  import { hops, partAt, type Playing } from '../elements/playing';
  import Words from '../elements/Words.svelte';
  import type { Wording } from '../elements/words';
  import { useMotion } from '../materials/linked.svelte';
  import Plane from '../materials/Plane.svelte';
  import { resized } from '../materials/resized';
  import Mirror from '../elements/Mirror.svelte';
  import Swap from '../materials/Swap.svelte';
  import { screen as size } from '../tokens/screen';
  import { lasts, waits } from '../tokens/hands';
  import Edge from './Edge.svelte';
  import Hero from './Hero.svelte';
  import type { Featured } from './featured';
  import { useFlight, type Spot } from './flight.svelte';
  import type { Hands } from './hands.svelte';
  import { handKeys } from './keyboard';
  import { useAnyMenu } from './menus.svelte';

  let { playing, open, onclose, ongone, onplay, onseek, host, words, look, volume = $bindable(), muted = $bindable(false), covered = false, quiet = false, under = 0, fresh = false, hands, reel, next, name, line, onnext, onstay, controls = $bindable(false), stands = $bindable(0) }: {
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
    /** What comes after it, once it is time for that. It takes the screen, and what plays goes on as a card in the corner. Its `note` says when it starts. Keep it until the next one plays. */
    next?: Featured;
    /** What that card says, like the name of the episode and where it is in its series. Without them its title and line. */
    name?: string;
    line?: string;
    /** On to the next one now. */
    onnext?: () => void;
    /** Someone wants what plays back on the whole screen: a press on the card, or Escape. Leave out `next` from then on. */
    onstay?: () => void;
    /** Whether the controls are there, for what comes and goes along with them, like the pill. */
    controls?: boolean;
    /** How high the controls are, in px, or 0 while they are away. For what stands above them, like a `Caption`. */
    stands?: number;
  } = $props();
  const { fade, focus, follow, share, swipe } = useMotion(), flight = useFlight(), menu = useAnyMenu();
  const song = $derived(playing.kind === 'song');

  // It is made where the small one is, and only then grows.
  let up = $state(false), still = $state(untrack(() => fresh)), from = $state.raw<Spot>(), pulled = $state(0), element = $state<HTMLElement>(), before: HTMLElement | undefined;
  onMount(() => {
    before = (document.activeElement as HTMLElement | null) ?? undefined;
    return () => { flight.open = false; flight.out = 0; flight.large = undefined; };
  });
  $effect(() => {
    const wanted = open;
    untrack(() => {
      still = fresh;
      if (still) from = undefined;
      else if (wanted) from = flight.place?.(false) ?? from; else from = flight.place?.(true) ?? from;
      if (wanted) { flight.open = true; handKeys(() => element, () => open); wake(); void tick().then(() => { up = open; }); }
      else flight.open = up = false;
    });
  });
  const gone = () => { if (!open && element) { ongone?.(); handKeys(() => before); } };
  const start: Attachment<HTMLElement> = (node) => {
    for (const side of ['left', 'top', 'width', 'height'] as const) {
      if (from) node.style.setProperty(`--${side}`, `${from[side].toFixed(2)}px`);
      else node.style.removeProperty(`--${side}`);
    }
  };

  // What comes next has the screen, and what plays is on its way to its corner, or back.
  const aside = $derived(up && !!next && !song);
  /** Any of the way out, all of the way there. */
  let out = $state(false), corner = $state(false);
  /** The next one plays now. The picture goes back unseen, and then comes into focus in its place. */
  let turn = $state<'back' | 'in'>(), lead = $state.raw<Featured>(), was = untrack(() => playing.id);
  $effect.pre(() => { if (next) lead = next; });
  $effect.pre(() => { const id = playing.id; untrack(() => { if (id !== was && out) turn = 'back'; was = id; }); });
  // by hand: near enough that nobody sees one take over from the other
  const went = (share: number) => { out = share > 0; corner = aside && share > 0.99; if (!out && turn === 'back') turn = 'in'; };
  $effect(() => { if (turn !== 'in') return; const timer = setTimeout(() => { turn = undefined; }, waits.settles); return () => clearTimeout(timer); });
  $effect(() => { if (!open) turn = undefined; });
  /** What part of it plays in the card, like its credits. Its chapters say nothing there. */
  const part = $derived(partAt({ ...playing, chapters: undefined }, playing.at));
  const leads = $derived(aside || out || !!turn);

  // The controls.
  let awake = $state(true), keys = $state(false), timer: ReturnType<typeof setTimeout> | undefined;
  const stays = $derived(song || !!playing.paused || menu() || !!hands.page || hands.keys || hands.moving !== undefined || hands.pointing !== undefined || hands.holds || keys);
  const there = $derived(up && !aside && !covered && !quiet && pulled === 0 && (awake || stays));
  $effect(() => { controls = there; stands = there ? foot : 0; });
  $effect(() => { const to = hands; Object.assign(to, { there, full: can ? full : undefined, flip, wake, home: element }); return () => { to.there = false; }; });
  function wake() { awake = true; clearTimeout(timer); timer = setTimeout(() => { awake = false; }, lasts.glance * 1000); }
  $effect(() => { if (!stays) untrack(wake); });
  // What brought it back to the film was a hand on something else, so the controls wait for the next one.
  $effect(() => { if (quiet) return () => { clearTimeout(timer); awake = false; }; });
  $effect(() => () => clearTimeout(timer));

  // by hand: until the film says what it is
  let wide = $state(0), high = $state(0), ratio = $state(16 / 9);
  const foot = $derived(hands.high);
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
<section aria-label={`Playing: ${playing.title}`} tabindex="-1" class:high={size.narrow} class:away={!there && !aside && !(quiet && awake)} bind:this={element} {@attach screen}
  onfocusin={({ target }) => { keys = target !== element && (target as Element).matches(':focus-visible'); }} onfocusout={() => { keys = false; }}>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (the keys for the same are on the window) -->
  <div class="hand" onclick={tap} ondblclick={() => { whole = !whole; }} {@attach swipe((far) => { pulled = far; }, onclose, 'down')}></div>
  <!-- On a sheet of its own, or its blur would show the words of the page that lies under all of this. -->
  {#if leads && lead}<Plane past><div class="under"></div><div class="next" inert={!aside}><Hero full titles={[lead]} {covered}>{#snippet actions()}<Button material="clear" icon="play" label="Play now" onclick={onnext} />{/snippet}</Hero></div></Plane>{/if}
  <Plane past>
    <div class="screen" {@attach focus(() => !still || up)}>
      <div class="behind" {@attach fade(() => up && !aside && turn !== 'back' && 1 - pulled, 'push')}></div>
      <!-- Its shares stand on the picture itself. On the section, which only holds glass, the glass would take them for its own move and be a picture behind. -->
      <div class="picture" class:still data-corner {@attach start} {@attach fits} {@attach share('--crop', () => whole || song, 'push')} {@attach share('--full', () => up, 'push', { gone, hear: (share) => { flight.out = Math.max(0, share); } })} {@attach share('--aside', () => aside && !turn, 'push', { hear: went })} {@attach share('--pulled', () => pulled, 'push')} {@attach (node) => { flight.large = () => node.getBoundingClientRect(); }} {@attach fade(() => (up || !!from) && !corner && turn !== 'back', 'push')}>
        <Swap id={playing.id} what={playing.art} by="fade">{#snippet children(art)}<img {@attach unbroken} src={art} alt="" draggable="false" onload={({ currentTarget }) => { const { naturalWidth, naturalHeight } = currentTarget as HTMLImageElement; if (naturalHeight && !song && !reel) ratio = naturalWidth / naturalHeight; }} />{/snippet}</Swap>
        {#if reel && !song}<div class="moving"><Mirror of={reel} onshape={(shape) => { ratio = shape; }} /></div>{/if}
      </div>
    </div>
  </Plane>

  {#if leads}<div class="card" inert={!corner} {@attach fade(() => corner && !turn, 'push')}><Card shape="wide" art={playing.art} {reel} name={name ?? playing.title} line={line ?? playing.line} caption="inside" badges={part ? [{ id: 'part', label: part }] : []} corners={{ 'top-left': ['part'] }} action={{ icon: 'fullscreen', label: part ? `Back to the ${part.toLowerCase()}` : 'Back to it', onclick: () => onstay?.() }} onclick={() => onstay?.()} /></div>{/if}
  <Edge at="bottom" by="focus" shade shown={there && song} stands={high} />
  <Plane>
    {#each [false, true] as top (top)}
      <div class="said" class:top {@attach follow('--rise', () => (there ? foot : 0), 'refocus')} {@attach focus(() => up && !leads && pulled === 0 && !song && !under && top === hands.talks)}>{#if words}<Words {...look}>{words}</Words>{/if}</div>
    {/each}
    <div class="all" inert={!there} {@attach focus(() => there)}>
      <div class="corner"><Button bare material="clear" icon="down" label="Back to the page" onclick={onclose} /></div>
      {#if song}<div class="cover"><Swap id={playing.id} what={playing.art}>{#snippet children(art)}<div class="square" data-corner><img {@attach unbroken} src={art} alt="" draggable="false" /></div>{/snippet}</Swap></div>{/if}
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
    /* From there to a wide card in the corner. */
    --aside: 0; --by: clamp(0, var(--aside), 1); --card: var(--size-card); --card-wide: min(var(--card) * var(--shape-wide), 100vw - 2 * var(--space-edge)); --card-top: calc(100% - var(--space-edge) - var(--card));
    /* All of it in sight, or filled. */
    --crop: 0; --fit-wide: 100%; --fit-high: 100%;
    --left: 0px; --top: 0px; --width: 100%; --height: 100%;
    /* Where it is on that way. What comes into focus where it stands is there already. */
    --at: var(--full);
    --small: calc(1 - var(--at));
    /* Pulled down it goes along with the finger and gets smaller, down to half. */
    --less: calc(1 - var(--pulled) / 2);
    /* by hand: round after the first eighth of the way */
    --corner: calc(max(0, var(--small), min(1, var(--pulled) * 8)) * (var(--height-row) / 2 - var(--space-tight)) + var(--by) * var(--radius));
    --side: calc(var(--height-row) + var(--by) * (var(--card) - var(--height-row)));
    position: absolute;
    /* Where it goes: in the middle, as large as it fits, or over all of the screen. */
    --wide: calc(var(--fit-wide) + (100% - var(--fit-wide)) * var(--crop));
    --high: calc(var(--fit-high) + (100% - var(--fit-high)) * var(--crop));
    /* by hand: it follows the finger down and stays near the middle */
    left: calc((var(--left) * var(--small) + ((100% - var(--wide)) / 2 + var(--wide) * var(--pulled) / 4) * var(--at)) * (1 - var(--aside)) + (100% - var(--space-edge) - var(--card-wide)) * var(--aside));
    top: calc((var(--top) * var(--small) + ((100% - var(--high)) / 2 + 100% * var(--pulled)) * var(--at)) * (1 - var(--aside)) + var(--card-top) * var(--aside));
    width: calc((var(--width) * var(--small) + var(--wide) * var(--at)) * var(--less) * (1 - var(--aside)) + var(--card-wide) * var(--aside));
    height: calc((var(--height) * var(--small) + var(--high) * var(--at)) * var(--less) * (1 - var(--aside)) + var(--card) * var(--aside));
    overflow: hidden;
    opacity: 0;
    visibility: hidden;
  }
  /* Past the screen there is nothing of the hero, and its blur would find the page there. */
  .under { position: absolute; inset: 0; background: var(--canvas); }
  .next { position: absolute; inset: var(--space-section); pointer-events: auto; }
  /* Across from the words, or where it is narrow and those take all of the foot, at the top. */
  .card { position: absolute; right: var(--space-edge); bottom: var(--space-edge); pointer-events: auto; opacity: 0; visibility: hidden; }
  .high .picture { --card-top: var(--space-edge); }
  .high .card { top: var(--space-edge); bottom: auto; }
  .picture.still { --at: 1; }
  img { display: block; width: 100%; height: 100%; object-fit: cover; }
  .picture > :global(*) { height: 100%; }
  .moving { position: absolute; inset: 0; }
  .all { position: absolute; inset: 0; display: grid; grid-template: minmax(0, 1fr) auto / minmax(0, 1fr); opacity: 0; visibility: hidden; }
  .corner { position: absolute; top: var(--space-edge); left: var(--space-edge); }
  .pill { --clear: 0px; grid-row: 2; height: var(--clear); }
  /* How high the controls stand that it makes way for. */
  .said { --rise: 0px; position: absolute; inset: auto var(--space-edge) calc(max(var(--rise), var(--space-edge)) + var(--space-gap)); text-align: center; pointer-events: none; opacity: 0; visibility: hidden; }
  /* Under the corners, while friends talk where it stood. */
  .said.top { inset-block: calc(var(--space-edge) + var(--size-control) + var(--space-gap)) auto; }
  /* In the middle of what the controls leave free, as large as a panel or as fits. */
  .cover { container-type: size; margin: var(--reach-blur) var(--space-edge) var(--space-section); }
  .cover :global(.slot) { display: grid; place-content: center; }
  .square { --corner: var(--radius); --side: var(--size-panel); width: min(var(--size-panel), 100cqw, 100cqh); aspect-ratio: var(--shape-square); overflow: hidden; }
</style>
