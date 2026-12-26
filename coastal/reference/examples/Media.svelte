<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { name: 'Saltglass' }, with: { size: { boxed: true, shape: 'wide' }, framed: { size: 'control' } }, more: [{ title: 'art', all: { 'Without one': { bare: true } } }] };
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
