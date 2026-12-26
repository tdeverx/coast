<!--
  How a picture answers and what it says about itself, whatever its shape: pointed at, held down, picked, and how far along it is.
  A `Card` stands its picture in one. So does anything smaller, so a face in a list and a poster on a page are one family.
-->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { useGlide } from '../materials/gliding.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Plane from '../materials/Plane.svelte';
  import Shade from '../materials/Shade.svelte';
  import type { LookName } from './card';
  import Icon from './Icon.svelte';
  import Sign from './Sign.svelte';
  import Surface from './Surface.svelte';
  import Text from './Text.svelte';
  let { look = 'lift', shape = 'poster', small = false, near = false, held = false, picked, aside = false, done, inside = false, name, line, children }: {
    look?: LookName;
    shape?: 'poster' | 'wide' | 'square' | 'circle';
    /** It stands in a line, as high as a control. */
    small?: boolean;
    /** Pointed at, or reached by keyboard. */
    near?: boolean;
    held?: boolean;
    /** Whether it is one of those picked. Leave it out while nothing is being picked. */
    picked?: boolean;
    /** Another one beside it is pointed at, for a look where the rest steps back. */
    aside?: boolean;
    /** How far along it is, from 0 to 1. */
    done?: number;
    /** Its name stands in the foot of the picture, over any glass. The line under it comes up when it is pointed at. */
    inside?: boolean;
    name?: string;
    line?: string;
    /** The picture: a `Media`. */
    children: Snippet;
  } = $props();
  const { share, focus, follow } = useMotion();
  /** The part of the edge that is behind them, as an angle from the middle: on a wide picture the same angle is not the same length. */
  const ratio = $derived(shape === 'poster' ? 2 / 3 : shape === 'wide' ? 16 / 9 : 1); // by hand: the shapes in tokens.css
  const turn = $derived.by(() => {
    if (!done || done >= 1) return done ? 360 : 0; // by hand: all the way round, in degrees
    if (shape === 'circle') return done * 360; // by hand: the same
    const half = ratio / 2, whole = 2 * (ratio + 1);
    let far = done * whole;
    for (const [length, at] of [[half, (d: number) => [d, 0.5]], [1, (d: number) => [half, 0.5 - d]], [ratio, (d: number) => [half - d, -0.5]], [1, (d: number) => [-half, d - 0.5]], [half, (d: number) => [d - half, 0.5]]] as [number, (d: number) => [number, number]][]) {
      if (far <= length) { const [x, y] = at(far); return ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360; } // by hand: degrees
      far -= length;
    }
    return 360; // by hand: the same
  });
  const picking = $derived(picked !== undefined), marks = $derived(picking || done !== undefined);
  /** The rest of the row steps back. */
  const dims = $derived(look === 'spot' || look === 'stage' || look === 'glide' || look === 'lens' || (look === 'frost' && small));
  /** A sheet of glass comes over it, never over a small one: its rim would be most of the picture. It is made while there is nothing to see of it yet, and then it comes. With `glide` one travels along the row to it as well, see `Glide`. */
  const glide = useGlide(), row = $derived(look === 'glide' && !small ? glide() : undefined);
  const wants = $derived(!small && (look === 'glass' || look === 'stage' || look === 'glide' ? near || !!picked : look === 'frost' && (aside || picked === false)));
  let made = $state(false), here = $state(false), much = $state(0), frosts = $state(0), gives = $state(0);
  /** Seen at nothing once, so there is something to come from. Set at the same time as it is made, all of it would be there at once. */
  let ready = false;
  $effect(() => { if (!wants) here = false; else if (ready) here = true; else made = true; });
  const still = () => untrack(() => { ready = here = wants; made = wants; });
  let box = $state<HTMLElement>();
  $effect(() => {
    if (!row || !box || !near) return;
    const node = box, all = row;
    all.come({ node, round: shape === 'circle' });
    return () => all.leave();
  });
  /** The round glass: it comes where the pointer comes in, follows it, and never hangs over the edge. With the keyboard it is in the middle. */
  let lens = $state.raw<{ x: number; y: number }>(), lensMade = $state(false), lensHere = $state(false), lensMuch = $state(0);
  const lensWants = $derived(look === 'lens' && !small && (near || !!picked));
  let lensReady = false;
  $effect(() => { if (!lensWants) lensHere = false; else if (lensReady) lensHere = true; else lensMade = true; });
  const lensStill = () => untrack(() => { lensReady = lensHere = lensWants; lensMade = lensWants; });
  const follows: Attachment<HTMLElement> = (node) => {
    if (look !== 'lens' || small) return;
    const over = node.parentElement!, stop = new AbortController();
    const middle = () => ({ x: node.offsetWidth / 2, y: node.offsetHeight / 2 });
    const to = (event: PointerEvent) => {
      if (event.pointerType === 'touch' || picked) return;
      const room = node.getBoundingClientRect(), half = room.height / 6, x = event.clientX - room.left, y = event.clientY - room.top; // by hand: half of its third
      if (shape !== 'circle') { lens = { x: Math.min(room.width - half, Math.max(half, x)), y: Math.min(room.height - half, Math.max(half, y)) }; return; }
      const mid = middle(), far = Math.hypot(x - mid.x, y - mid.y), most = room.width / 2 - half, by = far > most ? most / far : 1;
      lens = { x: mid.x + (x - mid.x) * by, y: mid.y + (y - mid.y) * by };
    };
    over.addEventListener('pointermove', to, { signal: stop.signal });
    $effect(() => { if (picked || !lens) lens = middle(); });
    return () => stop.abort();
  };
  const corner = $derived(shape === 'circle' ? undefined : '');
</script>

<span class="look" class:small class:round={shape === 'circle'} data-look={look} 
  data-lg-capture-edge bind:this={box} {@attach follows} {@attach look === 'lens' && follow('--x', () => lens?.x, 'carry')} {@attach look === 'lens' && follow('--y', () => lens?.y, 'carry')} {@attach share('--near', () => near, 'carry')} {@attach share('--held', () => held, 'carry')} {@attach share('--picked', () => !!picked, 'carry')} {@attach share('--aside', () => aside || picked === false, 'refocus')} {@attach share('--marks', () => marks, 'carry')} {@attach share('--part', () => !!done && done < 1, 'carry')} {@attach follow('--turn', () => turn, 'push', 'deg')}>
  <span class="face">
    {@render children()}
    {#if look === 'edge' || look === 'track' || look === 'frame' || dims}<span class="over dim" data-corner={corner}></span>{/if}
    <!-- The glass does not see this one, so through it the picture is as light as it was. -->
    {#if look === 'lens' && !small}<span class="over dim lit" data-corner={corner} data-lg-ignore></span>{/if}
    {#if look === 'edge' || look === 'track'}<span class="over line thin" data-corner={corner}></span>{/if}
    {#if look === 'edge'}<span class="over line solid" data-corner={corner}></span>{/if}
    {#if look === 'track'}
      {#if done}<span class="over line run" data-corner={corner} data-lg-ignore></span>{/if}
      <span class="over line solid" data-corner={corner}></span>
    {/if}
    {#if look === 'frame'}
      <span class="over line gap" data-corner={corner}></span><span class="over line outer" data-corner={corner}></span>
      {#if done}<span class="over line run" data-corner={corner} data-lg-ignore></span>{/if}
    {/if}
    {#if inside && !small}<span class="over" data-corner={corner}><Shade edge="bottom" /></span>{/if}
  </span>
  {#if made}
    <span class="over sheet" {@attach share('--frosts', () => !!picked, 'refocus', { hear: (now) => { frosts = now; } })} {@attach share('--gives', () => held, 'carry', { hear: (now) => { gives = now; } })} {@attach share('--here', () => here, 'refocus', { hear: (now) => { much = now; }, gone: still })}><Surface material={look === 'frost' ? 'glass' : 'clear'} frosts={look === 'glass' || look === 'stage' ? frosts : 0} {gives} lit shape={shape === 'circle' ? 'round' : 'corner'} size="panel" {much}><span class="high"></span></Surface></span>
  {/if}
  {#if lensMade}
    <span class="lens" {@attach share('--here', () => lensHere, 'refocus', { hear: (now) => { lensMuch = now; }, gone: lensStill })}><Surface material={picked ? 'glass' : 'clear'} shape="circle" size="panel" much={lensMuch}>{#if picked}<Icon name="check" size="large" />{/if}</Surface></span>
  {/if}
  {#if inside && !small}
    <Plane><span class="foot"><Text lines={1}>{name}</Text>{#if line}<span class="more"><Text role="small" quiet lines={1}>{line}</Text></span>{/if}</span></Plane>
  {/if}
  {#if look === 'cut' && marks}
    <span class="mark">{#if picking}{#if picked}<span class="disc full"><Icon name="check" size="small" /></span>{:else}<span class="disc empty"></span>{/if}{:else if done === 1}<span class="disc full"><Icon name="check" size="small" /></span>{:else}<Sign value={done ?? 0} size={small ? 'small' : 'large'} />{/if}</span>
  {/if}
  {#if (look === 'track' || look === 'frame' || look === 'glass' || look === 'stage') && !small}<span class="over tick" {@attach focus(() => !!picked, look === 'glass' || look === 'stage' ? 'refocus' : 'carry')}><Icon name="check" size="large" /></span>{/if}
  {#if (look === 'spot' || look === 'glide' || look === 'frost') && !small && picked}<span class="over middle"><Surface material="glass" shape="circle"><Icon name="check" /></Surface></span>{/if}
</span>

<style>
  .look { --near: 0; --held: 0; --picked: 0; --aside: 0; --marks: 0; --part: 0; --turn: 0turn; --x: 0px; --y: 0px; --corner: var(--outer-corner, var(--radius)); --side: var(--outer-card, var(--size-card)); position: relative; display: block; width: max-content; flex: none; }
  .look { --tall: var(--side); }
  .small { --side: var(--outer-height, var(--size-control)); }
  .face { position: relative; display: block; }
  .over { position: absolute; inset: 0; pointer-events: none; overflow: clip; }
  .round .over { border-radius: var(--radius-round); }
  .line { box-sizing: border-box; border: 0 solid var(--ink); }

  /* The old card on main: 1.5 px at half strength in the light of the picture, then 3 px at full strength over a picture that is 40% darker. */
  .dim { background: color-mix(in srgb, var(--canvas) calc(var(--dark) * 100% / 100), transparent); --dark: calc(max(var(--near), var(--held) * 1.5, 0) * 40); } /* by hand: main's own 40, and half as much again while held */
  .thin { mix-blend-mode: overlay; border-width: calc(var(--size-line) * (0.75 + 0.75 * var(--near))); border-color: color-mix(in srgb, var(--ink) calc((1 + var(--near)) * 100% / 2), transparent); } /* by hand: main's own 1.5 and 3 px */
  .solid { border-width: calc(var(--size-line) * 1.5); border-color: color-mix(in srgb, var(--ink) calc(100% * var(--picked)), transparent); } /* by hand: the same 3 px */

  /* The same line, which also fills as you go. */
  [data-look='track'] .dim { --dark: calc(max(var(--near) * 40, var(--held) * 60, var(--picked) * 60)); } /* by hand: as above */
  [data-look='track'] .solid { border-width: calc(var(--size-line) * (1.5 + 0.5 * var(--picked))); } /* by hand: a little heavier than the line that fills */
  .run { border-width: calc(var(--size-line) * (1.5 + 0.5 * var(--near))); mask-image: conic-gradient(var(--canvas) var(--turn), transparent 0); } /* by hand: as heavy as the line it fills */
  /* by hand: three tenths is enough to see where the rest of the line runs. On a dark picture its light is not enough, so here it turns white for good, and stays light where there is a part to go. */
  [data-look='track'] .solid { border-color: color-mix(in srgb, var(--ink) calc(100% * max(var(--picked), var(--near) * (1 - 0.7 * var(--part)))), transparent); }
  .small .run, .small .solid { border-width: var(--size-line); }

  /* The picture lets go of its edge. */
  [data-look='frame'] .dim { --dark: calc(var(--picked) * 40); } /* by hand: as above */
  [data-look='frame'] { --let: max(var(--near), var(--picked), var(--marks)); }
  .gap { border-color: var(--canvas); border-width: calc(var(--let) * (var(--size-line) + var(--space-tight)) + var(--held) * var(--space-tight)); }
  .small .gap { border-width: calc(var(--let) * 2 * var(--size-line)); } /* by hand: the line and as much again */
  .outer { border-width: var(--size-line); border-color: color-mix(in srgb, var(--ink) calc(100% * max(var(--near), var(--picked), 0.4 * var(--marks))), transparent); } /* by hand: a line that is only there to be filled is as light as any other */
  [data-look='frame'] .run { border-width: var(--size-line); }

  /* The rest steps back. */
  :is([data-look='spot'], [data-look='stage'], [data-look='glide'], [data-look='lens'], [data-look='frost']) .dim { --dark: calc(max(var(--aside) * 60, var(--held) * 30)); } /* by hand: the shade, and half of it */
  :is([data-look='stage'], [data-look='glass']):not(.small) .dim { --dark: calc(max(var(--aside) * 60, var(--held) * 12)); } /* by hand: held down, the glass over it answers, so only a touch of shade */
  [data-look='lens'] .lit { --dark: calc(max(var(--near) * 60, var(--picked) * 40) * (1 - var(--aside))); } /* by hand: the shade, and less where the lens holds a tick */

  .sheet { overflow: visible; }
  .sheet .high { display: block; height: calc(var(--tall) - 2 * var(--space-gap)); }
  .lens { position: absolute; left: calc(var(--x) - var(--tall) / 6); top: calc(var(--y) - var(--tall) / 6); width: calc(var(--tall) / 3); height: calc(var(--tall) / 3); pointer-events: none; } /* by hand: a third of the picture */
  .lens :global(.coastal-surface) { width: 100%; height: 100%; pointer-events: none; }
  .lens :global(.inside) { place-items: center; place-content: center; }
  .sheet :global(.coastal-surface) { pointer-events: none; }

  .foot { position: absolute; inset: auto var(--space-gap) var(--space-gap); pointer-events: none; }
  .round .foot { inset-inline: calc(100% / 5); text-align: center; } /* by hand: where a circle is still wide enough for words */
  /* It comes up out of nothing: what is not there yet runs out softly, and is not cut off. by hand: the soft stretch is as long as the line is high */
  .more { display: block; height: calc(var(--near) * var(--space-gap)); }
  .more > :global(*) { mask-image: linear-gradient(var(--canvas) calc((2 * var(--near) - 1) * var(--space-gap)), transparent calc(2 * var(--near) * var(--space-gap))); }

  /* What it has to say stands in a bite out of its corner, the way a status does on a face. */
  [data-look='cut'] { --bite: calc((var(--size-icon-large) / 2 + var(--space-tight)) * var(--marks)); --at: calc(var(--size-icon-large) / 2); }
  [data-look='cut'].round { --at: calc(var(--side) * 0.146); } /* by hand: (1 - √½) / 2, where the round edge is halfway between two sides */
  [data-look='cut'].small { --bite: calc((var(--size-icon-small) / 2 + var(--size-line)) * var(--marks)); --at: calc(var(--size-icon-small) / 3); } /* by hand: out over the corner, like the dot on a face */
  [data-look='cut'] .face { mask-image: radial-gradient(circle at calc(100% - var(--at)) calc(100% - var(--at)), transparent var(--bite), var(--canvas) calc(var(--bite) + var(--size-line) / 4)); } /* by hand: a soft edge, so the cut is not torn */
  .mark { position: absolute; right: var(--at); bottom: var(--at); translate: calc(100% / 2) calc(100% / 2); display: grid; place-items: center; scale: calc(1 + 0.15 * var(--near)); } /* by hand: enough to see it answer */
  .disc { display: grid; place-items: center; width: var(--size-icon-large); height: var(--size-icon-large); border-radius: var(--radius-round); box-sizing: border-box; color: var(--canvas); }
  .small .disc { width: var(--size-icon-small); height: var(--size-icon-small); }
  .disc.full { background: var(--ink); }
  .empty { border: var(--size-line) solid var(--ink); }

  .middle { display: grid; place-items: center; }
  .middle :global(.coastal-surface) { pointer-events: none; }
  .tick { display: grid; place-items: center; opacity: 0; visibility: hidden; }
</style>
