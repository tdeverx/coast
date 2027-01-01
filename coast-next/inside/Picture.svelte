<!-- The picture of one part, filling what it stands in. Without one, its number on its title's colour. One that would give something away is out of focus, one that is not there is in black and white. -->
<script lang="ts">
  import { Blurred, Shade, Text } from '../../coastal';
  import { mine, type Inside, type Part } from './data.svelte';
  let { inside, part, small = false, top = false }: { inside: Inside; part: Part; /** The size of a stamp. */ small?: boolean; /** Kept to its top, for a cover that is cut off. */ top?: boolean } = $props();
  const art = $derived((small && part.mini) || part.art), sealed = $derived(mine.sealed(inside, part)), gone = $derived(['missing', 'soon'].includes(mine.state(part)));
</script>

<span class="picture" class:small class:top data-grey={gone ? '' : undefined}>
  {#if art && sealed}<Blurred {art} />
  {:else if art}<img src={art} alt="" draggable="false" data-cover="out" />
  {:else}{#if inside.back && !small}<Blurred art={inside.back} /><Shade />{:else}<Shade glow={inside.tint} />{/if}<span class="number">{#if small}<Text role="small" quiet counts>{part.n}</Text>{:else}<Text role="hero" quiet counts>{part.n}</Text>{/if}</span>{/if}
</span>

<style>
  .picture { position: absolute; inset: 0; display: block; overflow: hidden; background: var(--fill-quiet); border-radius: inherit; }
  .number { position: absolute; inset: 0; display: grid; place-items: center; }
  .top img { object-position: top; }
</style>
