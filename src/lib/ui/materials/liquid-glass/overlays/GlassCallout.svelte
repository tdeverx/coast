<script lang="ts">
  import Material from '../Material.svelte';
  import CalloutMotion from './CalloutMotion.svelte';
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import type { Finish } from './state';

  let {
    pointAt, radius = 22, material, tint, appearance, adaptive, children,
    element = $bindable(), ...rest
  }: Omit<HTMLAttributes<HTMLElement>, 'children'> & Finish & { pointAt?: Element | null; radius?: number; element?: HTMLElement; children?: Snippet } = $props();
</script>

<Material {...rest} bind:element {radius} {material} {tint} {appearance} {adaptive} floating options={{ overhang: 14 }}>
  {@render children?.()}
  <CalloutMotion target={pointAt} {radius} />
</Material>
