<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { name: 'Saltglass' }, range: { clear: [0, 1, 0.05] }, with: { size: { boxed: true, shape: 'wide' } }, more: [{ title: 'art', all: { 'Without one': { bare: true } } }, { title: 'clear', all: { '0%': { clear: 0 }, '50%': { clear: 0.5 }, '100%': { clear: 1 } } }] };
</script>
<script lang="ts">
  import { Media } from '../../index';
  import Plate from '../../tools/Plate.svelte';
  import { morgan, saltglass } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  const { boxed, bare, ...rest } = $derived(options);
  const art = $derived(bare ? undefined : options.shape === 'circle' ? morgan.face : options.shape === 'wide' || options.shape === 'square' ? saltglass.wide : saltglass.tall);
</script>

{#if options.size === 'fill'}<Plate><Media {...rest} {art} /></Plate>{:else}<Media {...rest} {art} />{/if}
