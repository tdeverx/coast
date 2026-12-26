<!-- One picture. As a card it is the same height everywhere, and the shape sets the width. A title to open is a `Card`, which stands on this. -->
<script lang="ts">
  import Text from './Text.svelte';
  let { art, name, shape = 'poster', size = 'card' }: {
    art?: string;
    /** Without a picture, a circle shows its first letter. */
    name: string;
    /** A circle is for a person, or for a picture that stands in for an icon. */
    shape?: 'poster' | 'wide' | 'square' | 'circle';
    /** A card, as high as a control, to stand in a row, or as big as the piece it is in. */
    size?: 'card' | 'control' | 'fill';
  } = $props();
</script>

<div class="media" data-body data-corner={shape === 'circle' ? undefined : ''} data-shape={shape} data-size={size}>{#if art}<img src={art} alt={name} draggable="false" loading="lazy" decoding="async" />{:else if shape === 'circle' && name}<Text role={size === 'control' ? 'small' : 'title'}>{[...name][0]}</Text>{/if}</div>

<style>
  .media { position: relative; height: var(--outer-card, var(--size-card)); aspect-ratio: var(--shape-poster); --corner: var(--outer-corner, var(--radius)); --side: var(--outer-card, var(--size-card)); background: var(--fill-quiet); overflow: hidden; }
  [data-shape='wide'] { aspect-ratio: var(--shape-wide); }
  [data-shape='square'], [data-shape='circle'] { aspect-ratio: var(--shape-square); }
  /* A letter is a face like any other: what is behind it shows through it no more than through a picture. */
  [data-shape='circle'] { display: grid; place-items: center; border-radius: var(--radius-round); background: linear-gradient(var(--fill-quiet), var(--fill-quiet)), var(--canvas); }
  [data-size='control'] { --side: var(--outer-height, var(--size-control)); height: var(--side); }
  [data-size='fill'] { height: 100%; }
  /* Out of the flow, or Safari makes whatever stands round it as wide as the file is. */
  img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; }
</style>
