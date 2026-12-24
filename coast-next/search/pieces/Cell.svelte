<!--
  Everything the bar can hold is this one cell. What it is decides the start of it: an icon, a cover in its own shape, or a face.
  What it does decides the end: further in, out of Coast, how many, or something you set right there.
  How much it matters decides its size.
-->
<script lang="ts">
  import Icon from '../../../coastal/elements/Icon.svelte';
  import Segmented from '../../../coastal/elements/Segmented.svelte';
  import Surface from '../../../coastal/elements/Surface.svelte';
  import Text from '../../../coastal/elements/Text.svelte';
  import Shade from '../../../coastal/materials/Shade.svelte';
  import { inkOf, useAnswer } from '../../../coastal/materials/answer.svelte';
  import type { Item } from '../brain/bar.svelte';
  import { smallOf, sourceOf, wideOf } from '../brain/library';
  import Face from './Face.svelte';
  import Slider from './Slider.svelte';
  import Toggle from './Toggle.svelte';
  let { item, lit = false, here = false, now = true, onpick, onpoint }: {
    item: Item;
    /** The one the keys are on. */
    lit?: boolean;
    /** You are there now. */
    here?: boolean;
    /** Not one that is leaving, whose name another may have by now. */
    now?: boolean;
    onpick: () => void; onpoint?: () => void;
  } = $props();
  // Pointed at and reached by the keys are one thing here. Only being held down comes from the hand.
  const answer = useAnswer(() => true, () => false), steps = $derived(Math.max(answer.steps, Number(lit) + Number(here)));
  const fit = $derived(item.fit ?? 'line'), set = $derived(item.control);
  // Big, the picture is behind it. In a row, it has the shape of what it is.
  const behind = $derived(fit === 'banner' ? wideOf(item.title) : item.kind === 'universe' ? smallOf(item.title) : '');
  const cover = $derived(!behind && fit === 'row' && item.kind !== 'person' ? item.title?.tall : undefined);
  const shape = $derived(item.title?.kind === 'artist' ? 'round' : item.title?.medium === 'listen' ? 'square' : 'poster');
  const done = $derived(item.title?.done && item.title.done < 1 && (item.kind === 'title' || fit === 'banner') ? item.title.done : 0);
  const say = $derived([item.name, item.note, item.href && `opens ${sourceOf(item.title?.medium ?? 'watch').name}`].filter(Boolean).join(', '));
</script>

<div class="cell" data-corner class:lit class:here data-answer={steps || undefined} data-fit={fit} data-kind={item.kind} onpointermove={onpoint}>
  {#if behind}<span class="behind"><img src={behind} alt="" /><Shade edge="left" />{#if fit === 'banner'}<Shade edge="bottom" />{/if}</span>{/if}
  {#if item.href}<a class="hit" id={now ? `bar-${item.id}` : undefined} role="option" aria-selected={lit} aria-label={say} href={item.href} target="_blank" rel="noreferrer" {@attach answer.watch}></a>
  {:else}<button class="hit" id={now ? `bar-${item.id}` : undefined} type="button" role="option" aria-selected={lit} aria-current={here ? 'page' : undefined} aria-label={say} onclick={onpick} {@attach answer.watch}></button>{/if}
  <div class="line" data-ink={inkOf(steps)}>
    {#if item.person}<Face name={item.person.name} on={item.person.on} />
    {:else if cover}<span class="cover" data-corner data-shape={shape}><img src={cover} alt="" /></span>
    {:else}<Icon name={item.icon} />{/if}
    <span class="words"><Text role={fit === 'banner' ? 'title' : fit === 'tile' ? 'small' : 'body'}>{item.name}</Text>{#if item.note && (fit === 'row' || fit === 'banner')}<Text role="small" quiet>{item.note}</Text>{/if}</span>
    {#if fit !== 'tile'}
      {#if item.note && (fit === 'half' || fit === 'line')}<Text role="small" quiet>{item.note}</Text>{/if}
      {#if set?.type === 'switch'}<Toggle label={item.name} on={set.on} onchange={set.set} />
      {:else if set?.type === 'slider'}<span class="track"><Slider label={item.name} value={set.value} onchange={set.set} /></span>
      {:else if item.aside}
        <Text role="small" quiet>{sourceOf(item.title!.medium).name}</Text>
        <Surface shape="circle" label="{item.aside.name}, {item.name}" onclick={item.aside.run}><Icon name={item.aside.icon} /></Surface>
        <Icon name="external" />
      {:else if item.next}<Icon name="right" />{/if}
    {/if}
  </div>
  {#if set?.type === 'choice'}<div class="under"><Segmented label={item.name} bind:value={() => set.value, set.set} options={set.options.map((value) => ({ value, label: value }))} /></div>{/if}
  {#if done}<span class="done"><progress value={done}></progress></span>{/if}
</div>

<style>
  /* `--start` is where everything starts: as far from the glass as the magnifying glass above it. */
  .cell { --side: var(--size-control); --corner: calc(var(--radius) - var(--space-tight)); --start: calc(var(--space-gap) - var(--space-tight)); --outer-corner: max(0px, calc(var(--corner) - var(--space-nest))); position: relative; display: grid; grid-template-columns: minmax(0, 1fr); align-content: end; height: 100%; min-height: var(--size-control); background: var(--fill-quiet); color: var(--ink); overflow: clip; pointer-events: none; transition: background var(--motion); }
  [data-answer='1'] { --steps: 1; }
  [data-answer='2'] { --steps: 2; }
  [data-answer='3'] { --steps: 3; }
  .here { color: var(--accent); }
  /* Not yours: no body of its own until you are on it. */
  [data-kind='outside']:not(.lit) { background: none; }
  .hit { position: absolute; inset: 0; padding: 0; border: 0; border-radius: inherit; corner-shape: inherit; background: color-mix(in srgb, var(--ink) calc(var(--steps, 0) * var(--opacity-hover)), transparent); transition: background var(--motion); cursor: pointer; pointer-events: auto; outline-offset: calc(-1 * var(--size-line)); }
  .line { position: relative; display: flex; align-items: center; gap: var(--space-nest); min-height: var(--size-control); padding: 0 var(--start); }
  .words { flex: 1; min-width: 0; }
  .words > :global(.text) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .track { flex: 2; }
  .under { position: relative; padding: 0 var(--space-nest) var(--space-nest); }

  [data-fit='tile'] { --side: var(--height-row); min-height: var(--height-row); align-content: center; }
  [data-fit='tile'][data-kind='person'] { min-height: calc(var(--height-row) + var(--space-gap)); }
  [data-fit='tile'] > .line { flex-direction: column; justify-content: center; gap: var(--space-tight); min-height: 0; padding: 0; text-align: center; }
  [data-fit='tile'] .words { flex: none; max-width: 100%; }

  [data-fit='row'] { --side: var(--height-row); min-height: var(--height-row); align-content: center; }
  [data-fit='row'] > .line { padding: var(--space-nest) var(--start) var(--space-nest) var(--space-nest); }
  [data-kind='universe'] > .line { padding-left: var(--start); }
  .cover { flex: none; height: var(--height-row); aspect-ratio: var(--shape-poster); --corner: var(--outer-corner); --side: calc(var(--height-row) * var(--shape-poster)); background: var(--fill-quiet); overflow: hidden; }
  [data-shape='square'], [data-shape='round'] { --side: var(--height-row); aspect-ratio: var(--shape-square); }
  [data-shape='round'] { --corner: var(--radius-round); }
  img { display: block; width: 100%; height: 100%; object-fit: cover; }

  [data-fit='banner'] { --side: calc(2 * var(--height-row)); min-height: calc(2 * var(--height-row)); }
  [data-fit='banner'] > .line { padding-block: var(--space-gap); }
  .behind { position: absolute; inset: 0; }

  .done { position: absolute; inset: auto 0 0; height: var(--space-tight); }
  progress { display: block; width: 100%; height: 100%; border: 0; appearance: none; background: var(--fill-quiet); }
  progress::-webkit-progress-bar { background: var(--fill-quiet); }
  progress::-webkit-progress-value { background: var(--accent); }
  progress::-moz-progress-bar { background: var(--accent); }
</style>
