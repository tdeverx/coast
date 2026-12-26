<!--
  Someone, as their picture in a circle, with how they are as a dot on its edge, and a pin on the other side for whoever is kept at the top.
  Whoever has no picture has the first letter of their name, on a face just like one. Pressed, it answers like a `Card`: it is a picture too.
-->
<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import Dot from './Dot.svelte';
  import Icon from './Icon.svelte';
  import Media from './Media.svelte';
  import { useAnswer } from '../materials/answer.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { useWhole } from '../materials/whole.svelte';
  let { name, art, status, pinned, size = 'control', label = name, open, onclick }: {
    name: string;
    art?: string;
    /** How they are, like online or busy. Without a tone the dot is an outline, without a status there is none. Say it in words too, or in the label of what this stands in. */
    status?: { label: string; tone?: ComponentProps<typeof Dot>['tone'] };
    /** As high as a control, to stand in a row, or as big as the piece it is in. */
    size?: 'control' | 'fill';
    /** Kept at the top, as a pin across from the dot. It comes and goes by itself, so leave it out only for someone who cannot be. */
    pinned?: boolean;
    /** For a screen reader, when it can be pressed. */
    label?: string;
    /** Whether what it opens is open, for a screen reader. */
    open?: boolean;
    /** Makes it a button. */
    onclick?: () => void;
  } = $props();
  const { focus, share } = useMotion(), live = $derived(!!onclick);
  const whole = useWhole(() => live), answer = useAnswer(() => live, () => false);
</script>

<span class="avatar" class:marked={!!status} class:pins={pinned !== undefined} data-who={name} data-body data-size={size} {@attach live && whole} {@attach pinned !== undefined && share('--pinned', () => !!pinned, 'push')}><span class="face"><Media {art} {name} shape="circle" {size} />{#if live}<span class="tint" data-tint data-answer={answer.steps}></span>{/if}</span>{#if status}<span class="status" title={status.label}><Dot tone={status.tone} /></span>{/if}{#if pinned !== undefined}<span class="pin" {@attach focus(() => !!pinned, 'push')}><Icon name="pin" size="small" on /></span>{/if}{#if live}<button class="open" type="button" data-lg-whole aria-label={label} aria-expanded={open} {onclick} {@attach answer.watch}></button>{/if}</span>

<style>
  /* How big the dot is, for a picture that goes somewhere where its status stands beside it. */
  .avatar { --marked: 1; --pinned: 0; position: relative; display: block; flex: none; width: max-content; }
  .avatar[data-size='fill'] { width: 100%; height: 100%; }
  .face { position: relative; display: block; height: 100%; }
  /* The picture makes room for the dot, so whatever it stands on shows between the two. by hand: a soft edge as thin as a hair, so the cut does not look torn */
  .marked, .pins { --in: calc(var(--space-nest) / 2); --at: calc(100% - var(--in)); --clear: calc(var(--in) + var(--size-line)); --dot: radial-gradient(circle at var(--at) var(--at), transparent calc(var(--marked) * var(--clear)), var(--canvas) calc(var(--marked) * (var(--clear) + var(--size-line) / 4))); }
  .marked > .face { mask: var(--dot); }
  /* As far in as the dot, and as much clear round it. by hand: the same soft edge */
  .pins { --round: calc(var(--size-icon-small) / 2 + var(--size-line)); --kept: radial-gradient(circle at var(--in) var(--at), transparent calc(var(--marked) * var(--pinned) * var(--round)), var(--canvas) calc(var(--marked) * var(--pinned) * (var(--round) + var(--size-line) / 4))); }
  .pins > .face { mask: var(--kept); }
  .pins.marked > .face { mask: var(--dot), var(--kept); mask-composite: intersect; }
  .status { position: absolute; right: 0; bottom: 0; display: flex; scale: var(--marked); }
  .pin { position: absolute; left: calc((var(--space-nest) - var(--size-icon-small)) / 2); bottom: calc((var(--space-nest) - var(--size-icon-small)) / 2); display: flex; scale: calc(var(--marked) * var(--pinned)); pointer-events: none; }
  .tint, .open { position: absolute; inset: 0; border-radius: var(--radius-round); }
  .open { padding: 0; border: 0; background: none; cursor: pointer; }
</style>
