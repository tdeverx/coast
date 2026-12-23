<!-- Coast's plate: give it a title's id and it finds the artwork. The glass itself is ui-next/system/Plate.svelte. -->
<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import Plate from '../../system/Plate.svelte';
  import { tall, wide } from './data';
  let { art, shape = 'wide', ...rest }: Omit<ComponentProps<typeof Plate>, 'src'> & { art?: string; shape?: 'wide' | 'tall' } = $props();
</script>
<Plate {...rest} src={art && (shape === 'tall' ? tall(art) : wide(art))} />
