<!--
  An icon that shows how much, how far or when, and not only what it is about. It stands where an icon would and is as heavy as one.
  When what it shows changes, it glides there.
-->
<script lang="ts">
  import { nearScreen } from '../materials/near';
  import { useLink, useMotion } from '../materials/linked.svelte';
  import Icon, { type IconName } from './Icon.svelte';
  import { hands, part, pieces, type SignName } from './sign-of';
  let { as = 'pie', value = 0, of = 1, icon = 'star', size = 'normal', tone }: {
    as?: SignName;
    /** From 0 to 1. For `parts` and `count` how many, for `clock` the hour, like 22.5. */
    value?: number;
    /** For `parts`: out of how many. Above eight they run together into one ring. */
    of?: number;
    /** For `fill` and `along`: which icon. */
    icon?: IconName;
    /** `title`: as high as the capitals and figures of a title beside it, and a little lighter. */
    size?: 'small' | 'normal' | 'large' | 'title';
    /** Its colour, by the same rule as an `Icon`. */
    tone?: 'success' | 'warning' | 'info' | 'danger';
  } = $props();
  // by hand: parts of the square of 24 every icon is drawn on, with the weight of `Icon`. The slice is a line so thick that it reaches the middle
  const edge = $derived(size === 'title' ? { r: 10.2, thick: 3.2 } : { r: 10.2, thick: 2.7 }), slice = { r: 3.1, thick: 6.2 }, lines = [19, 12, 5], bar = { first: 5, next: 7, foot: 21, high: 18 };
  // by hand: from the top round, in degrees
  const top = -90, round = 360;
  /** Where the hands of a clock end. by hand: clear of the ring round them */
  const ends = $derived(size === 'title' ? { short: 8.6, long: 6.8 } : { short: 8, long: 5.6 });
  const { follow } = useMotion(), link = useLink(), id = $props.id();
  const few = $derived(as === 'parts' && of <= 8), ring = $derived(pieces(of)); // by hand: more pieces than that cannot be told apart
  const share = $derived(as === 'parts' ? (few ? 0 : part(value / of)) : part(value)), at = $derived(hands(value));
  const filled = new Set<IconName>(['heart', 'star', 'bookmark', 'bell', 'chat', 'pin']);
  /** Each line of what plays goes up and down at its own pace. by hand: how high each stands when nothing moves */
  const rest = [0.45, 1, 0.65];
  let up = $state.raw(rest), node = $state<Element>();
  $effect(() => {
    if (as !== 'sound' || !node || link.still) return;
    let stop: (() => void) | undefined, past = 0;
    const off = nearScreen(node as HTMLElement, (is) => {
      stop?.(); stop = undefined;
      // by hand: three paces that never meet, each between a third and all of its height
      if (is) stop = link.glide((dt) => { past += dt; up = [5.1, 6.7, 4.3].map((pace, i) => 0.65 + 0.35 * Math.sin(past * pace + i * 2)); return true; });
    });
    return () => { off(); stop?.(); };
  });
</script>

<!-- by hand: parts of the square of 24 every icon is drawn on, with the weight of `Icon` -->
{#if as === 'fill' || as === 'along'}
  <span class="sign" data-size={size} data-tone={tone}><span class="faint"><Icon name={icon} size={size === 'title' ? 'normal' : size} /></span>
    <svg class="over" viewBox="0 0 24 24" aria-hidden="true">
      <clipPath id={id}><rect class={as} x="-2" y="-2" width="28" height="28" {@attach follow('--level', () => share, 'push', '')} /></clipPath>
      <g clip-path="url(#{id})"><Icon name={icon} on={filled.has(icon)} /></g>
    </svg></span>
{:else}
  <svg class="sign" viewBox="0 0 24 24" data-share data-size={size} data-tone={tone} aria-hidden="true" bind:this={node} data-lg-ignore={as === 'sound' ? '' : undefined}>
    {#if as === 'pie' || (as === 'parts' && !few)}
      <circle cx="12" cy="12" r={edge.r} class:quiet={as === 'parts'} />
      <circle class="level" cx="12" cy="12" r={as === 'pie' ? slice.r : edge.r} stroke-width={as === 'pie' ? slice.thick : edge.thick} pathLength="1" transform="rotate(-90 12 12)" {@attach follow('--level', () => share, 'push', '')} />
    {:else if as === 'parts'}
      {#each { length: of }, i (i)}<circle class:quiet={i >= Math.round(value)} cx="12" cy="12" r={edge.r} pathLength="1" stroke-dasharray="{ring.long} 1" transform="rotate({top + round * (i / of + ring.open / 2)} 12 12)" />{/each}
    {:else if as === 'clock'}
      <circle cx="12" cy="12" r={edge.r} />
      <line class="hand" x1="12" y1="12" x2="12" y2={ends.short} {@attach follow('--turn', () => at.short, 'push', 'deg')} /><line class="hand" x1="12" y1="12" x2="12" y2={ends.long} {@attach follow('--turn', () => at.long, 'push', 'deg')} />
    {:else if as === 'count'}
      {#each lines as y, i (y)}<line class:quiet={i >= value} x1="3" y1={y} x2="21" y2={y} />{/each}
    {:else}
      {#each up as high, i (i)}<line x1={bar.first + bar.next * i} x2={bar.first + bar.next * i} y1={bar.foot} y2={bar.foot - bar.high * high} />{/each}
    {/if}
  </svg>
{/if}

<style>
  .sign { --icon: var(--size-icon); position: relative; display: block; flex: none; width: var(--icon); height: var(--icon); }
  [data-size='small'] { --icon: var(--size-icon-small); }
  [data-size='large'] { --icon: var(--size-icon-large); }
  /* by hand: a circle has to be a little higher than a figure to look as high, and its line a little lighter than a figure's, which closes up less space */
  [data-size='title'] { --icon: calc(1cap * 1.06); font: var(--text-title); }
  [data-tone='success'] { color: var(--success); }
  [data-tone='warning'] { color: var(--warning); }
  [data-tone='info'] { color: var(--info); }
  [data-tone='danger'] { color: var(--danger); }
  svg { fill: none; stroke: currentColor; stroke-width: 2.7; stroke-linecap: round; overflow: visible; }
  [data-size='title'] { stroke-width: 3.2; } /* by hand: as said above */
  [data-size='title'] > .faint, .faint > :global(svg) { width: 100%; height: 100%; }
  circle { stroke-linecap: butt; }
  .over { position: absolute; inset: 0; width: 100%; height: 100%; }
  .over :global(svg) { width: 100%; height: 100%; }
  .faint { --share: var(--opacity-off); display: block; }
  .quiet { stroke-opacity: var(--opacity-off); }
  .level { --level: 0; stroke-dasharray: var(--level) 1; }
  .hand { --turn: 0turn; transform-box: view-box; transform-origin: center; transform: rotate(var(--turn)); stroke-width: 2.4; } /* by hand: room between two hands */
  [data-size='title'] > .hand { stroke-width: 2.7; } /* by hand: the same */
  .fill { --level: 0; transform-box: fill-box; transform: translateY(calc((1 - var(--level)) * 100%)); }
  .along { --level: 0; transform-box: fill-box; transform: translateX(calc((var(--level) - 1) * 100%)); }
</style>
