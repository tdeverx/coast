<!-- One theme in `Themes`: a picture with a few small pieces on it that are really made of it. Far from the screen there is only the picture. -->
<script lang="ts">
  import { inkOf, useAnswer } from '../materials/answer.svelte';
  import { nearScreen } from '../materials/near';
  import type { Theme } from '../materials/theme';
  import Themed from '../materials/Themed.svelte';
  import Icon from './Icon.svelte';
  import Media from './Media.svelte';
  import Surface from './Surface.svelte';
  import Text from './Text.svelte';
  let { name, theme, art, shape = 'wide', on = false, large = false, onpick }: {
    name: string;
    theme: Theme;
    /** What the pieces stand on. */
    art: string;
    /** As wide as a still, or square, with more of the picture between its pieces. */
    shape?: 'wide' | 'square';
    /** It is the one in use. */
    on?: boolean;
    /** Its pieces as large as on a page. */
    large?: boolean;
    onpick: () => void;
  } = $props();
  const answer = useAnswer(() => true, () => false);
  let near = $state(false);
  const size = $derived(large ? 'control' : 'small'), icon = $derived(large ? 'normal' : 'small');
  /** What comes up under a finger is clear glass of its own, so here it is the clear glass. */
  const held = $derived({ ...theme, primary: theme.controls });
</script>

<div class="sample" class:square={shape === 'square'} {@attach (node) => nearScreen(node, (is) => { near = is; })}>
  <Media size="fill" {shape} {art} name="" />
  <button class="hit" data-tint data-corner data-answer={answer.steps || undefined} type="button" role="radio" aria-checked={on} aria-label={name} onclick={onpick} {@attach answer.watch}></button>
  {#if near}<div class="pieces" class:large aria-hidden="true">
    <Themed {theme}>
      <div class="top">
        <Surface material="clear" shape="circle" {size}><Icon name="play" size={icon} /></Surface>
        <Themed theme={held}><span class="slider"><span class="line"></span><span class="thumb"><Surface material="clear" shape="round" {size}><span class="wide"></span></Surface></span></span></Themed>
      </div>
      <Surface material="glass" shape="round" {size}><span class="name" data-ink={inkOf(Math.max(answer.steps, Number(on)))}><Text role={large ? 'body' : 'small'} lines={1}>{name}</Text></span>{#if on}<Icon name="check" size={icon} />{/if}</Surface>
    </Themed>
  </div>{/if}
</div>

<style>
  .sample { --outer-corner: var(--radius); --corner: var(--radius); --side: var(--width-half); position: relative; aspect-ratio: var(--shape-wide); }
  .square { aspect-ratio: var(--shape-square); }
  .hit { position: absolute; inset: 0; padding: 0; border: 0; cursor: pointer; pointer-events: auto; }
  .pieces { position: absolute; inset: var(--space-nest); display: grid; grid-template-columns: minmax(0, 1fr); align-content: space-between; pointer-events: none; }
  .pieces :global(*) { pointer-events: none; }
  .large { inset: var(--space-gap); }
  .large .slider { width: var(--size-dial); }
  .top { display: flex; align-items: center; justify-content: space-between; }
  .slider { position: relative; display: grid; align-items: center; justify-items: center; width: var(--width-least); }
  /* The line of a `Slider`, under what comes up over it. */
  .line { grid-area: 1 / 1; width: 100%; height: var(--space-tight); border-radius: var(--radius-round); background: color-mix(in srgb, var(--ink) var(--opacity-shade), transparent); }
  .thumb { grid-area: 1 / 1; width: var(--size-control); }
  .wide { width: 100%; }
  .name { flex: 1; min-width: 0; }
</style>
