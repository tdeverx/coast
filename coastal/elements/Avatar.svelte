<!-- Someone, as their picture in a circle, with how they are as a dot on its edge. Whoever has no picture has the first letter of their name. -->
<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import Dot from './Dot.svelte';
  import Media from './Media.svelte';
  let { name, art, status, size = 'control' }: {
    name: string;
    art?: string;
    /** How they are, like online or busy. Without a tone the dot is an outline, without a status there is none. Say it in words too, or in the label of what this stands in. */
    status?: { label: string; tone?: ComponentProps<typeof Dot>['tone'] };
    /** As high as a control, to stand in a row, or as big as the piece it is in. */
    size?: 'control' | 'fill';
  } = $props();
</script>

<span class="avatar" class:marked={!!status} data-who={name} data-body data-size={size}><span class="face"><Media {art} {name} shape="circle" {size} /></span>{#if status}<span class="status" title={status.label}><Dot tone={status.tone} /></span>{/if}</span>

<style>
  /* How big the dot is, for a picture that goes somewhere where its status stands beside it. */
  .avatar { --marked: 1; position: relative; display: block; flex: none; width: max-content; }
  .avatar[data-size='fill'] { width: 100%; height: 100%; }
  .face { display: block; height: 100%; }
  /* The picture makes room for the dot, so whatever it stands on shows between the two. by hand: a soft edge as thin as a hair, so the cut does not look torn */
  .marked > .face { --at: calc(100% - var(--space-nest) / 2); --clear: calc(var(--space-nest) / 2 + var(--size-line)); mask: radial-gradient(circle at var(--at) var(--at), transparent calc(var(--marked) * var(--clear)), var(--canvas) calc(var(--marked) * (var(--clear) + var(--size-line) / 4))); }
  .status { position: absolute; right: 0; bottom: 0; display: flex; scale: var(--marked); }
</style>
