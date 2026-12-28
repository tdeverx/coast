<!-- A name and the line that belongs to it, one line each. The same under a picture, beside one, and in a row. -->
<script lang="ts">
  import Text from './Text.svelte';
  let { name, line, under = false, center = false, as = 'span' }: {
    name: string;
    /** What belongs to it, quieter. */
    line?: string;
    /** Under a picture: as wide as that, however long the name is. */
    under?: boolean;
    /** In the middle, under something round. */
    center?: boolean;
    /** What the name means, which changes nothing about how it looks. */
    as?: 'span' | 'p' | 'h2' | 'h3';
  } = $props();
</script>

<span class="named" class:under class:center><Text {as} lines={1}>{name}</Text>{#if line}<Text role="small" quiet lines={1}>{line}</Text>{/if}</span>

<style>
  .named { display: block; min-width: 0; }
  .under { width: 0; min-width: 100%; }
  .center { text-align: center; }
</style>
