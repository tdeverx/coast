<!-- A title as the one card, standing, with its name under it. -->
<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import { Card } from '../../coastal';
  import { icons, type Thing } from './taste.svelte';
  let { of, ...more }: { of: Thing } & Partial<ComponentProps<typeof Card>> = $props();
</script>

<Card name={of.name} art={of.tall} icon={icons[of.kind]} caption {...more} />
