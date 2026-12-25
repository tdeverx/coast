<!--
  How a picture answers and what it says about itself, whatever its shape: pointed at, held down, picked, and how far along it is.
  A `Card` stands its picture in one. So does anything smaller, so a face in a list and a poster on a page are one family.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Shade from '../materials/Shade.svelte';
  import type { LookName } from './card';
  import Icon from './Icon.svelte';
  import Pie from './Pie.svelte';
  import Surface from './Surface.svelte';
  import Text from './Text.svelte';
  let { look = 'lift', shape = 'poster', small = false, near = false, held = false, picked, aside = false, done, name, line, children }: {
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
    /** For the look that says it in the picture. */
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
  const corner = $derived(shape === 'circle' ? undefined : '');
</script>

<span class="look" class:small class:round={shape === 'circle'} data-look={look} 
  data-lg-capture-edge {@attach share('--near', () => near, 'carry')} {@attach share('--held', () => held, 'carry')} {@attach share('--picked', () => !!picked, 'carry')} {@attach share('--aside', () => aside || picked === false, 'refocus')} {@attach share('--marks', () => marks, 'carry')} {@attach share('--part', () => !!done && done < 1, 'carry')} {@attach follow('--turn', () => turn, 'push', 'deg')}>
  <span class="face">
    {@render children()}
    {#if look === 'edge' || look === 'track' || look === 'frame' || look === 'spot'}<span class="over dim" data-corner={corner}></span>{/if}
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
    {#if look === 'foot' && !small}
      <span class="over" data-corner={corner}><Shade edge="bottom" /><span class="over full"></span>
        <span class="foot"><span class="words"><Text lines={1}>{name}</Text>{#if line}<span class="more"><Text role="small" quiet lines={1}>{line}</Text></span>{/if}</span>{#if picked && shape !== 'circle'}<Icon name="checkCircle" />{/if}</span></span>
    {/if}
  </span>
  {#if look === 'glass' && !small && (near || picked)}
    <span class="over sheet"><Surface material={picked ? 'glass' : 'clear'} shape={shape === 'circle' ? 'round' : 'corner'} size="panel"><span class="high"></span></Surface></span>
  {/if}
  {#if look === 'cut' && marks}
    <span class="mark">{#if picking}{#if picked}<span class="disc full"><Icon name="check" size="small" /></span>{:else}<span class="disc empty"></span>{/if}{:else if done === 1}<span class="disc full"><Icon name="check" size="small" /></span>{:else}<Pie done={done ?? 0} size={small ? 'small' : 'large'} />{/if}</span>
  {/if}
  {#if look !== 'cut' && look !== 'plate' && look !== 'lift' && look !== 'edge' && !small && look !== 'foot' && look !== 'spot'}<span class="over tick" {@attach focus(() => !!picked, 'carry')}><Icon name="check" size="large" /></span>{/if}
  {#if look === 'spot' && !small && picked}<span class="over middle"><Surface material="glass" shape="circle"><Icon name="check" /></Surface></span>{/if}
</span>

<style>
  .look { --near: 0; --held: 0; --picked: 0; --aside: 0; --marks: 0; --part: 0; --turn: 0turn; --corner: var(--outer-corner, var(--radius)); --side: var(--outer-card, var(--size-card)); position: relative; display: block; width: max-content; flex: none; }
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
  [data-look='spot'] .dim { --dark: calc(max(var(--aside) * 60, var(--held) * 30)); } /* by hand: the shade, and half of it */

  .sheet { overflow: visible; }
  .sheet .high { display: block; height: calc(var(--tall) - 2 * var(--space-gap)); }
  .sheet :global(.coastal-surface) { pointer-events: none; }

  .full { background: color-mix(in srgb, var(--ink) calc(100% * var(--picked)), transparent); mask-image: linear-gradient(transparent calc(100% / 2), var(--canvas) calc(100% * 0.8)); } /* by hand: clear of the middle, whole behind the words */
  .foot { position: absolute; inset: auto var(--space-gap) var(--space-gap); display: flex; align-items: center; gap: var(--space-nest); color: color-mix(in srgb, var(--ink) calc(100% - 100% * var(--picked)), var(--canvas)); }
  .round .foot { inset-inline: calc(100% / 5); text-align: center; } /* by hand: where a circle is still wide enough for words */
  .words { flex: 1; min-width: 0; }
  .more { height: calc(var(--near) * var(--space-gap)); overflow: clip; }

  /* What it has to say stands in a bite out of its corner, the way a status does on a face. */
  [data-look='cut'] { --bite: calc((var(--size-icon-large) / 2 + var(--space-tight)) * var(--marks)); --at: calc(var(--size-icon-large) / 2); }
  [data-look='cut'].round { --at: calc(var(--side) * 0.146); } /* by hand: (1 - √½) / 2, where the round edge is halfway between two sides */
  [data-look='cut'].small { --bite: calc((var(--size-icon-small) / 2 + var(--size-line)) * var(--marks)); --at: calc(var(--size-icon-small) / 3); } /* by hand: out over the corner, like the dot on a face */
  [data-look='cut'] .face { mask-image: radial-gradient(circle at calc(100% - var(--at)) calc(100% - var(--at)), transparent var(--bite), var(--canvas) calc(var(--bite) + var(--size-line) / 4)); } /* by hand: a soft edge, so the cut is not torn */
  .mark { position: absolute; right: var(--at); bottom: var(--at); translate: calc(100% / 2) calc(100% / 2); display: grid; place-items: center; scale: calc(1 + 0.15 * var(--near)); } /* by hand: enough to see it answer */
  .disc { display: grid; place-items: center; width: var(--size-icon-large); height: var(--size-icon-large); border-radius: var(--radius-round); box-sizing: border-box; color: var(--canvas); }
  .small .disc { width: var(--size-icon-small); height: var(--size-icon-small); }
  .disc.full { background: var(--ink); mask-image: none; }
  .empty { border: var(--size-line) solid var(--ink); }

  .middle { display: grid; place-items: center; }
  .middle :global(.coastal-surface) { pointer-events: none; }
  .tick { display: grid; place-items: center; opacity: 0; visibility: hidden; }
</style>
