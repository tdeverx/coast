<!-- One piece of a `Mosaic`: its part of the picture, or the dark in its place. -->
<script lang="ts">
  import { useAnswer } from '../materials/answer.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { pointed } from '../materials/pointed';
  import Icon from './Icon.svelte';
  import Text from './Text.svelte';
  let { name, line, done = false, art, place, near, onpoint, onclick }: {
    name: string;
    line?: string;
    done?: boolean;
    art: string;
    /** Where it lies in the picture, each from 0 to 1. */
    place: { left: number; top: number; wide: number; high: number };
    near: boolean;
    onpoint: () => void;
    onclick: () => void;
  } = $props();
  const { share, focus } = useMotion(), answer = useAnswer(() => true, () => false);
  const put = (node: HTMLElement) => { for (const [key, value] of Object.entries(place)) node.style.setProperty(`--${key}`, String(value)); };
</script>

<div class="piece" {@attach put}>
  <span class="face" data-corner {@attach share('--done', () => done, 'refocus', { little: true })} {@attach share('--near', () => near, 'carry', { little: true })}>
    <img data-cover="out" src={art} alt="" draggable="false" />
    <span class="dim"></span>
    <span class="lock" {@attach focus(() => !done && !near)}><Text quiet><Icon name="key" size="small" /></Text></span>
    <span class="says" {@attach focus(() => near)}><Text role="small" lines={2}>{name}</Text></span>
    <button class="hit" data-hit type="button" data-corner aria-label={[name, line, done ? 'Got it' : 'Not yet'].filter(Boolean).join(', ')} onfocus={onpoint} {onclick} {@attach answer.watch} {@attach (node) => pointed(node, (is) => { if (is) onpoint(); })}></button>
  </span>
</div>

<style>
  .piece { --left: 0; --top: 0; --wide: 1; --high: 1; position: absolute; left: calc(var(--left) * 100%); top: calc(var(--top) * 100%); width: calc(var(--wide) * 100%); height: calc(var(--high) * 100%); padding: calc(var(--space-tight) / 2) 0; }
  /* A piece too small for words has none. What it is for is said beside the picture as well. */
  .face { container-type: size; --done: 0; --near: 0; --corner: var(--space-nest); --side: var(--size-control); position: absolute; inset: calc(var(--space-tight) / 2); overflow: hidden; background: var(--fill-quiet); }
  /* The whole picture, moved so that its own part of it lies here. */
  img { position: absolute; left: calc(-100% * var(--left) / var(--wide)); top: calc(-100% * var(--top) / var(--high)); display: block; width: calc(100% / var(--wide)); height: calc(100% / var(--high)); max-width: none; }
  .dim { position: absolute; inset: 0; background: color-mix(in srgb, var(--canvas) calc(max((1 - var(--done)) * (0.88 - var(--near) * 0.2), var(--near) * 0.6) * 100%), transparent); } /* by hand: a hint of what is to come, and dark enough for words */
  .lock { position: absolute; inset: 0; display: grid; place-content: center; opacity: 0; visibility: hidden; }
  .says { position: absolute; inset: auto var(--space-nest) var(--space-nest); opacity: 0; visibility: hidden; pointer-events: none; }
  @container (max-width: 100px) { .says { display: none; } } /* by hand: two short words side by side */
  .hit { --corner: var(--space-nest); --side: var(--size-control); }
</style>
