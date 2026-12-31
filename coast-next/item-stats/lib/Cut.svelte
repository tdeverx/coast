<!-- A picture cut to any shape. Several can share one picture: they give the same box. -->
<script lang="ts">
  let { art, d, x, y, w, h, at, n = 0, aside = false, fit = 'xMidYMid slice' }: { art: string; d: string; x: number; y: number; w: number; h: number; at?: number; n?: number; aside?: boolean; fit?: string } = $props();
  const id = $props.id();
</script>

<clipPath {id}><path {d} clip-rule="evenodd" /></clipPath>
<g class="comes" class:aside style:--n={n} data-at={at}><g clip-path="url(#{id})"><image href={art} {x} {y} width={Math.max(0, w)} height={Math.max(0, h)} preserveAspectRatio={fit} /></g></g>
