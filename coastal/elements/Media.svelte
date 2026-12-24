<!-- The one media card. The same height everywhere, and the shape sets the width. -->
<script lang="ts">
  let { art, name, shape = 'poster', size = 'card' }: {
    art?: string;
    name: string;
    /** A circle is for a person, or for a picture that stands in for an icon. */
    shape?: 'poster' | 'wide' | 'square' | 'circle';
    /** A card, as high as a control, to stand in a row, or as big as the piece it is in. */
    size?: 'card' | 'control' | 'fill';
  } = $props();
</script>

<div class="media" data-body data-corner={shape === 'circle' ? undefined : ''} data-shape={shape} data-size={size}>{#if art}<img src={art} alt={name} draggable="false" />{/if}</div>

<style>
  .media { height: var(--size-card); aspect-ratio: var(--shape-poster); --corner: var(--outer-corner, var(--radius)); --side: var(--size-card); background: var(--fill-quiet); overflow: hidden; }
  [data-shape='wide'] { aspect-ratio: var(--shape-wide); }
  [data-shape='square'], [data-shape='circle'] { aspect-ratio: var(--shape-square); }
  [data-shape='circle'] { border-radius: var(--radius-round); }
  [data-size='control'] { --side: var(--outer-height, var(--size-control)); height: var(--side); }
  [data-size='fill'] { height: 100%; }
  img { display: block; width: 100%; height: 100%; object-fit: cover; }
</style>
