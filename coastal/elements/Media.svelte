<!-- The one media card. Two sizes, the same height everywhere, and the shape sets the width. -->
<script lang="ts">
  let { art, name, shape = 'poster', size = 'card' }: {
    art?: string;
    name: string;
    /** A circle is for a person, or for a picture that stands in for an icon. */
    shape?: 'poster' | 'wide' | 'square' | 'circle';
    /** A card, or as high as a control, to stand in a row. */
    size?: 'card' | 'control';
  } = $props();
</script>

<div class="media" data-shape={shape} data-size={size}>{#if art}<img src={art} alt={name} />{/if}</div>

<style>
  .media { height: var(--size-card); aspect-ratio: var(--shape-poster); border-radius: var(--outer-corner, var(--radius)); background: var(--fill-quiet); overflow: hidden; }
  [data-shape='wide'] { aspect-ratio: var(--shape-wide); }
  [data-shape='square'], [data-shape='circle'] { aspect-ratio: var(--shape-square); }
  [data-shape='circle'] { border-radius: var(--radius-round); }
  [data-size='control'] { height: var(--outer-height, var(--size-control)); }
  img { display: block; width: 100%; height: 100%; object-fit: cover; }
</style>
