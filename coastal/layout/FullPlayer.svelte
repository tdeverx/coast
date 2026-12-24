<!--
  What is playing, on the whole screen. The picture comes out of the small player and goes back into it, and plays on all the while.
  Everything you can do stands along the foot, on a blur and a dark that come up out of the edge, as the side has. Over a film they leave after a while.
  A song has nothing to hide, so there they stay, with the cover over them.
-->
<script lang="ts">
  import { onMount, tick, untrack, type ComponentProps, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Button from '../elements/Button.svelte';
  import { clock } from '../elements/note';
  import type { Playing } from '../elements/playing';
  import Scrubber from '../elements/Scrubber.svelte';
  import Slider from '../elements/Slider.svelte';
  import Surface from '../elements/Surface.svelte';
  import Text from '../elements/Text.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Plane from '../materials/Plane.svelte';
  import { pointed } from '../materials/pointed';
  import { resized } from '../materials/resized';
  import Swap from '../materials/Swap.svelte';
  import Controls from './Controls.svelte';
  import Edge from './Edge.svelte';
  import { useFlight, type Spot } from './flight.svelte';
  import { handKeys } from './keyboard';
  import { useAnyMenu } from './menus.svelte';
  import { screen as sizes } from '../tokens/screen';

  let { playing, open, onclose, ongone, onplay, onstop, onseek, onback, onskip, host, words, volume = $bindable(), muted = $bindable(false), tools, more, covered = false, quiet = false, under = 0, pages, controls = $bindable(false), stands = $bindable(0), corners = $bindable(0) }: {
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
    /** From 0 to 100. Without it there is no volume, like on a phone, which has its own buttons for that. */
    volume?: number;
    muted?: boolean;
    /** `Button`s with a `menu`, for what a film can be set to: subtitles, sound, quality. */
    tools?: Snippet;
    /** What comes up under the controls, like the episodes or the songs to come: a `Section` of `Card`s. */
    more?: { label: string; content: Snippet };
    /** Puts the controls in one pill of glass, small until someone goes to it, in place of the foot of the screen. What `tools` and `more` do stands in it: each of these gets a button, and opens in the same glass. */
    pages?: ComponentProps<typeof Controls>['pages'];
    /** How high what is said above the controls is, in px, like a `Caption`. The blur reaches under it, and the subtitles make way. */
    under?: number;
    /** Something else has the screen for a moment, like the side. It plays on, and its controls and keys wait. */
    covered?: boolean;
    /** Someone is busy with something else over it, like writing to friends. The controls stay away whatever the pointer does, and come back when it is asked for again. Its keys still work. */
    quiet?: boolean;
    /** Whether the controls are there, for what comes and goes along with them, like the pill. */
    controls?: boolean;
    /** How high the controls are, in px, or 0 while they are away. For what stands above them, like a `Caption`. */
    stands?: number;
    /** The same for the corners, for a `Chat`. A pill in the middle leaves them free where the screen is wide enough. */
    corners?: number;
  } = $props();
  /** Seconds without a hand until the controls leave. */
  const IDLE = 5;
  const { fade, focus, follow, share, swipe } = useMotion(), flight = useFlight(), menu = useAnyMenu();
  const song = $derived(playing.kind === 'song');

  // It is made where the small one is, and only then grows.
  let up = $state(false), from = $state.raw<Spot>(), pulled = $state(0), element = $state<HTMLElement>(), before: HTMLElement | undefined;
  onMount(() => {
    before = (document.activeElement as HTMLElement | null) ?? undefined;
    return () => { flight.open = false; flight.out = 0; flight.large = undefined; };
  });
  $effect(() => {
    const wanted = open;
    untrack(() => {
      if (wanted) { from = flight.place?.(false) ?? from; flight.open = true; handKeys(() => element, () => open); wake(); void tick().then(() => { up = open; }); }
      else { from = flight.place?.(true) ?? from; flight.open = up = false; shelf = false; }
    });
  });
  const gone = () => { if (!open && element) { ongone?.(); handKeys(() => before); } };
  const start: Attachment<HTMLElement> = (node) => {
    for (const side of ['left', 'top', 'width', 'height'] as const) {
      if (from) node.style.setProperty(`--${side}`, `${from[side].toFixed(2)}px`);
      else node.style.removeProperty(`--${side}`);
    }
  };

  // The pill: all of it is there, how wide that is, and what is open in it. A chat's pill fits beside it with half a panel to each side.
  let grown = $state(false), broad = $state(0), page = $state<string>(), fingers = $state(false), tall = $state(Infinity);
  const panel: Attachment<HTMLElement> = (node) => resized(() => { tall = node.offsetWidth; }, node);
  // The controls.
  let awake = $state(true), keys = $state(false), shelf = $state(false), moving = $state<number>(), pointing = $state<number>(), timer: ReturnType<typeof setTimeout> | undefined;
  const stays = $derived(song || !!playing.paused || menu() || shelf || grown && !fingers || !!page || keys || moving !== undefined || pointing !== undefined);
  const there = $derived(up && !covered && !quiet && pulled === 0 && (awake || stays));
  $effect(() => { controls = there; stands = there ? foot : 0; corners = pages && wide - broad > tall ? 0 : stands; });
  function wake() { awake = true; clearTimeout(timer); timer = setTimeout(() => { awake = false; }, IDLE * 1000); }
  $effect(() => { if (!stays) untrack(wake); });
  // What brought it back to the film was a hand on something else, so the controls wait for the next one.
  $effect(() => { if (quiet) return () => { clearTimeout(timer); awake = false; }; });
  $effect(() => () => clearTimeout(timer));

  let foot = $state(0), wide = $state(0), high = $state(0), ratio = $state(16 / 9);
  const measure: Attachment<HTMLElement> = (node) => resized(() => { foot = node.offsetHeight; }, node);
  const screen: Attachment<HTMLElement> = (node) => resized(() => { wide = node.offsetWidth; high = node.offsetHeight; }, node);
  /** As large as it can be with all of it in sight. */
  const fits: Attachment<HTMLElement> = (node) => {
    node.style.setProperty('--fit-wide', `${Math.min(wide, high * ratio).toFixed(2)}px`);
    node.style.setProperty('--fit-high', `${Math.min(high, wide / ratio).toFixed(2)}px`);
  };

  // What the line is pointed at or dragged to.
  const aim = $derived(moving ?? pointing);
  let aimed = $state(0);
  $effect.pre(() => { if (aim !== undefined) aimed = aim; });
  const chapter = (at: number) => playing.chapters?.findLast((one) => one.at <= at)?.title;
  const aiming: Attachment<HTMLElement> = (node) => { node.style.setProperty('--at', String(playing.length ? aimed / playing.length : 0)); };

  /** Filled, or all of it with bars beside it. */
  let whole = $state(false);
  let full = $state(false);
  const can = typeof document !== 'undefined' && document.fullscreenEnabled;
  const flip = () => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});

  let loud = $state(false), near = false, at = false;
  const listen: Attachment<HTMLElement> = (node) => {
    const stop = new AbortController(), { signal } = stop, read = () => { loud = near || at; };
    const past = pointed(node, (over) => { near = over; read(); });
    node.addEventListener('focusin', ({ target }) => { at = (target as Element).matches(':focus-visible'); read(); }, { signal });
    node.addEventListener('focusout', ({ relatedTarget }) => { if (!node.contains(relatedTarget as Node | null)) { at = false; read(); } }, { signal });
    return () => { past(); stop.abort(); };
  };

  const go = (by: number) => onseek(Math.min(playing.length, Math.max(0, playing.at + by)));
  const back = () => { if (page) page = undefined; else if (shelf) shelf = false; else onclose(); };
  const free: Record<string, () => void> = {
    Escape: back, m: () => { if (volume !== undefined) muted = !muted; }, z: () => { whole = !whole; }, f: () => { if (can) flip(); },
  };
  const led: Record<string, () => void> = { ' ': () => onplay(), k: () => onplay(), ArrowLeft: () => go(-10), ArrowRight: () => go(30) };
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
    if (shelf || page) { shelf = false; page = undefined; }
    else if (last === 'touch' && there && !stays) { clearTimeout(timer); awake = false; }
    else wake();
  }
</script>

<svelte:window onkeydown={key} onpointermove={(event) => { if (event.pointerType !== 'touch' && open) { keys = false; wake(); } }} onpointerdowncapture={(event) => { last = event.pointerType; fingers = last === 'touch'; busy = quiet; }} />
<svelte:document onfullscreenchange={() => { full = !!document.fullscreenElement; }} />

<!-- svelte-ignore a11y_no_noninteractive_tabindex (it takes the keyboard when it opens, for its keys) -->
<section aria-label={`Playing: ${playing.title}`} tabindex="-1" class:away={!there && !(quiet && awake)} bind:this={element} {@attach screen}
  onfocusin={({ target }) => { keys = target !== element && (target as Element).matches(':focus-visible'); }} onfocusout={() => { keys = false; }}>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (the keys for the same are on the window) -->
  <div class="hand" onclick={tap} ondblclick={() => { whole = !whole; }} {@attach swipe((far) => { pulled = far; }, onclose, 'down')}></div>
  <Plane past>
    <div class="screen">
      <div class="behind" {@attach fade(() => up && 1 - pulled, 'push')}></div>
      <!-- Its shares stand on the picture itself. On the section, which only holds glass, the glass would take them for its own move and be a picture behind. -->
      <div class="picture" data-corner {@attach start} {@attach fits} {@attach share('--crop', () => whole || song, 'push')} {@attach share('--full', () => up, 'push', { gone, hear: (share) => { flight.out = Math.max(0, share); } })} {@attach share('--pulled', () => pulled, 'push')} {@attach (node) => { flight.large = () => node.getBoundingClientRect(); }} {@attach fade(() => up || !!from, 'push')}>
        <Swap id={playing.id} what={playing.art} by="fade">{#snippet children(art)}<img src={art} alt="" draggable="false" onload={({ currentTarget }) => { const { naturalWidth, naturalHeight } = currentTarget as HTMLImageElement; if (naturalHeight && !song) ratio = naturalWidth / naturalHeight; }} />{/snippet}</Swap>
      </div>
    </div>
  </Plane>

  <Edge at="bottom" by="focus" shade shown={there && (!pages || song)} stands={song || shelf ? high : foot + under} />
  <Plane>
    <div class="said" {@attach follow('--rise', () => (there ? foot : 0), 'refocus')} {@attach focus(() => up && pulled === 0 && !song && !shelf && !under)}>{#if words}<Text as="p" role="long">{words}</Text>{/if}</div>
    <div class="all" inert={!there} {@attach focus(() => there)}>
      <div class="corner"><Button bare material="clear" icon="down" label="Back to the page" onclick={onclose} /></div>
      {#if song}<div class="cover"><Swap id={playing.id} what={playing.art}>{#snippet children(art)}<div class="square" data-corner><img src={art} alt="" draggable="false" /></div>{/snippet}</Swap></div>{/if}
      {#if pages}<div class="pill" {@attach measure}><div class="panel" {@attach panel}></div><Controls {playing} line={host ? `${host} has the controls` : playing.line ?? chapter(playing.at)} {host} shown={there} {keys} {pages} bind:page bind:volume bind:muted {full} bind:moving bind:pointing bind:grown bind:broad {onplay} ongo={go} {onseek} {onback} {onskip} {onstop} onfull={can ? flip : undefined} /></div>
      {:else}<div class="foot" {@attach measure}>
        <div class="line">
          <div class="lead" {@attach focus(() => aim === undefined, 'carry')}>
            <div class="names"><Swap fit="high" id={playing.id} what={playing}>{#snippet children(what)}<Text as="h2" role="long" lines={1}>{what.title}</Text>{@const line = host ? `${host} has the controls` : what.line ?? chapter(what.at)}{#if line}<Text quiet lines={1}>{line}</Text>{/if}{/snippet}</Swap></div>
            <Text counts>{clock(playing.at)}</Text><Text quiet counts>−{clock(playing.length - playing.at)}</Text>
          </div>
          <div class="aim" aria-hidden="true" {@attach aiming}><div {@attach focus(() => aim !== undefined, 'carry')}><Surface material="clear" shape="round" fit><Text counts>{clock(aimed)}</Text>{#if chapter(aimed)}<Text quiet lines={1}>{chapter(aimed)}</Text>{/if}</Surface></div></div>
          <Scrubber label={playing.title} at={playing.at} length={playing.length} chapters={playing.chapters} disabled={!!host} {onseek} bind:moving bind:pointing />
        </div>
        <div class="row" class:small={sizes.phone}>
          <div class="group">
            {#if song}<Button bare material="none" icon="skipBack" label="Previous song" disabled={!!host || !onback} onclick={onback} />{:else}<Button bare material="none" icon="rewind" label="Back 10 seconds" disabled={!!host} onclick={() => go(-10)} />{/if}
            <Button bare size="large" material="clear" icon={playing.paused ? 'play' : 'pause'} label={playing.paused ? 'Play' : 'Pause'} disabled={!!host} onclick={onplay} />
            {#if song}<Button bare material="none" icon="skip" label="Next song" disabled={!!host || !onskip} onclick={onskip} />{:else}<Button bare material="none" icon="forward" label="Forward 30 seconds" disabled={!!host} onclick={() => go(30)} />{/if}
            <Button bare material="none" icon="stop" label={host ? 'Leave' : 'Stop'} onclick={onstop} />
          </div>
          <div class="group">
            {#if volume !== undefined}<div class="volume" {@attach listen}>
              <div class="loud" inert={!loud} {@attach share('--loud', () => loud, 'carry')} {@attach focus(() => loud, 'carry')}><Slider label="Volume" bind:value={() => (muted ? 0 : volume!), (to) => { volume = to; muted = false; }} says={(to) => `${Math.round(to)} percent`} /></div>
              <Button bare material="none" icon={muted || !volume ? 'muted' : 'volume'} label={muted ? 'Sound on' : 'Mute'} onclick={() => { muted = !muted; }} />
            </div>{/if}
            {@render tools?.()}
            {#if more}<Button bare material="none" icon="list" label={more.label} pressed={shelf} onclick={() => { shelf = !shelf; }} />{/if}
            {#if can}<Button bare material="none" icon="fullscreen" label={full ? 'Leave full screen' : 'Full screen'} pressed={full} onclick={flip} />{/if}
          </div>
        </div>
        <div class="more" data-more><Swap fit="high" id={shelf ? 'more' : undefined} what={shelf ? more?.content : undefined}>{#snippet children(content)}<div class="shelf">{@render content()}</div>{/snippet}</Swap></div>
      </div>{/if}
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
    --small: calc(1 - var(--full));
    /* Pulled down it goes along with the finger and gets smaller, down to half. */
    --less: calc(1 - var(--pulled) / 2);
    --corner: calc(max(0, var(--small), min(1, var(--pulled) * 8)) * (var(--height-row) / 2 - var(--space-tight)));
    --side: var(--height-row);
    position: absolute;
    /* Where it goes: in the middle, as large as it fits, or over all of the screen. */
    --wide: calc(var(--fit-wide) + (100% - var(--fit-wide)) * var(--crop));
    --high: calc(var(--fit-high) + (100% - var(--fit-high)) * var(--crop));
    left: calc(var(--left) * var(--small) + ((100% - var(--wide)) / 2 + var(--wide) * var(--pulled) / 4) * var(--full));
    top: calc(var(--top) * var(--small) + ((100% - var(--high)) / 2 + 100% * var(--pulled)) * var(--full));
    width: calc((var(--width) * var(--small) + var(--wide) * var(--full)) * var(--less));
    height: calc((var(--height) * var(--small) + var(--high) * var(--full)) * var(--less));
    overflow: hidden;
    opacity: 0;
    visibility: hidden;
  }
  img { display: block; width: 100%; height: 100%; object-fit: cover; }
  .picture > :global(*) { height: 100%; }
  .all { position: absolute; inset: 0; display: grid; grid-template: minmax(0, 1fr) auto / minmax(0, 1fr); opacity: 0; visibility: hidden; }
  .corner { position: absolute; top: var(--space-edge); left: var(--space-edge); }
  .foot { grid-row: 2; padding-block-end: max(var(--space-edge), env(safe-area-inset-bottom)); }
  .pill { grid-row: 2; }
  .panel { width: var(--size-panel); height: 0; visibility: hidden; }
  .line { position: relative; padding-inline: var(--space-edge); }
  .lead { display: flex; align-items: end; gap: var(--space-gap); margin-block-end: var(--space-nest); opacity: 0; visibility: hidden; }
  .names { flex: 1; min-width: 0; }
  /* Over the place on the line, and never past its ends. */
  .aim { --at: 0; position: absolute; inset: auto var(--space-edge) calc(100% - var(--size-control)); display: grid; justify-items: start; pointer-events: none; }
  .aim > div { opacity: 0; visibility: hidden; position: relative; left: calc(100% * var(--at)); translate: calc(-100% * var(--at)); }
  .row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; row-gap: var(--space-nest); column-gap: var(--space-gap); padding-inline: var(--space-edge); margin-block-start: var(--space-nest); }
  .group { display: flex; align-items: center; gap: var(--space-gap); }
  /* Under each other, each in the middle, where a thumb is. */
  .small .group { flex: 1 0 100%; justify-content: center; }
  .volume { display: flex; align-items: center; }
  .loud { --loud: 0; width: calc(max(0, var(--loud)) * 2 * var(--size-control)); opacity: 0; visibility: hidden; }
  .shelf { padding-block-start: var(--space-gap); }
  /* How high the controls stand that it makes way for. */
  .said { --rise: 0px; position: absolute; inset: auto var(--space-edge) calc(max(var(--rise), var(--space-edge)) + var(--space-gap)); text-align: center; pointer-events: none; opacity: 0; visibility: hidden; }
  /* In the middle of what the controls leave free, as large as a panel or as fits. */
  .cover { container-type: size; margin: var(--reach-blur) var(--space-edge) var(--space-section); }
  .cover :global(.slot) { display: grid; place-content: center; }
  .square { --corner: var(--radius); --side: var(--size-panel); width: min(var(--size-panel), 100cqw, 100cqh); aspect-ratio: var(--shape-square); overflow: hidden; }
</style>
