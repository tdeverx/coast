<!-- A picture cut to any shape. Several can share one picture: they give the same box. Without a picture the shape is only just there. -->
<script lang="ts">
  import { useAside } from './aside.svelte';
  const back = useAside();
  let { art, d, x, y, w, h, at, n = 0, aside = false, fit = 'xMidYMid slice', filter }: { art?: string; d: string; x: number; y: number; w: number; h: number; at?: number; n?: number; aside?: boolean; fit?: string; /** A filter on the picture, never on the shape. */ filter?: string } = $props();
  const id = $props.id();
</script>

<g class="comes" {@attach back(() => aside)} style:--n={n} data-at={at}>
  {#if art}<clipPath {id}><path {d} clip-rule="evenodd" /></clipPath><g clip-path="url(#{id})"><g {filter}><image href={art} {x} {y} width={Math.max(0, w)} height={Math.max(0, h)} preserveAspectRatio={fit} /></g></g>
  {:else}<path class="ahead" {d} fill-rule="evenodd" />{/if}
</g>
