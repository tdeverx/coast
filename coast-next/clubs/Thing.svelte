<!-- A title as the one card. A book stands, everything else lies down. -->
<script lang="ts">
  import type { ComponentProps, Snippet } from 'svelte';
  import { Card } from '../../coastal';
  import { artOf, icons, shapeOf, type Thing } from './club.svelte';
  let { of, tall = false, ...more }: { of: Thing; /** Stands, whatever it is. */ tall?: boolean; menu?: Snippet } & Partial<ComponentProps<typeof Card>> = $props();
</script>

<Card name={of.name} art={tall ? of.tall : artOf(of)} shape={tall ? 'poster' : shapeOf(of)} icon={icons[of.kind]} caption {...more} />
